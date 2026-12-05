"""Puente local entre Oryon y MetaTrader 5.

Expone una API HTTP mínima en 127.0.0.1 para que el servidor de Oryon pueda
consultar la cuenta, validar símbolos y enviar órdenes al terminal de MT5.

Requisitos:
  - MetaTrader 5 abierto y con la cuenta iniciada.
  - Trading algorítmico habilitado (Herramientas > Opciones > Asesores Expertos).
  - `pip install MetaTrader5`
  - ORYON_BRIDGE_TOKEN definido en .env (o en el entorno).

Arranque:
  npm run mt5:bridge
"""

from __future__ import annotations

import hmac
import json
import math
import os
import sys
import threading
import time
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

try:
    import MetaTrader5 as mt5
except ImportError:  # pragma: no cover - mensaje pensado para el usuario
    print(
        "Falta el paquete MetaTrader5. Instálalo con:\n"
        "  python -m pip install MetaTrader5",
        file=sys.stderr,
    )
    raise SystemExit(1)

ROOT = Path(__file__).resolve().parent.parent
HOST = "127.0.0.1"
VERSION = "0.1.0"

MT5_LOCK = threading.Lock()
INITIALIZED = False


def load_env() -> None:
    """Carga .env, .env.local y .env.source sin depender de dotenv."""
    for name in (".env", ".env.local", ".env.source"):
        path = ROOT / name
        if not path.exists():
            continue
        for raw in path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            os.environ.setdefault(key, value)


load_env()

# El puerto se lee después de cargar .env: si se calcula antes, los cambios en
# ORYON_BRIDGE_PORT no surten efecto.
PORT = int(os.environ.get("ORYON_BRIDGE_PORT", "8765"))
TOKEN = os.environ.get("ORYON_BRIDGE_TOKEN", "").strip()
DRY_RUN = os.environ.get("ORYON_BRIDGE_DRY_RUN", "").lower() in {
    "1",
    "true",
    "yes",
}

# Modo "trade": opera en la cuenta del terminal abierto (destino).
# Modo "source": se conecta a una cuenta ajena con contraseña de inversor y
# solo permite lecturas. Es el terminal que Oryon usa para espiar al trader.
MODE = os.environ.get("ORYON_BRIDGE_MODE", "trade").strip().lower()
SOURCE_PATH = os.environ.get("ORYON_SOURCE_TERMINAL_PATH", "").strip()
SOURCE_LOGIN = int(os.environ.get("ORYON_SOURCE_LOGIN", "0") or 0)
SOURCE_PASSWORD = os.environ.get("ORYON_SOURCE_PASSWORD", "")
SOURCE_SERVER = os.environ.get("ORYON_SOURCE_SERVER", "").strip()
SOURCE_PORTABLE = os.environ.get("ORYON_SOURCE_PORTABLE", "1").lower() in {
    "1",
    "true",
    "yes",
}


def ensure_connection() -> None:
    global INITIALIZED
    if INITIALIZED and mt5.terminal_info() is not None:
        return
    if MODE == "source":
        if not SOURCE_PATH or not SOURCE_LOGIN:
            INITIALIZED = False
            raise RuntimeError(
                "El puente de origen necesita ORYON_SOURCE_TERMINAL_PATH y "
                "ORYON_SOURCE_LOGIN. Revisa .env.source."
            )
        if not mt5.initialize(
            SOURCE_PATH,
            login=SOURCE_LOGIN,
            password=SOURCE_PASSWORD,
            server=SOURCE_SERVER,
            timeout=60_000,
            portable=SOURCE_PORTABLE,
        ):
            INITIALIZED = False
            raise RuntimeError(
                f"No se pudo abrir la cuenta de origen: {mt5.last_error()}"
            )
        INITIALIZED = True
        return
    if not mt5.initialize():
        INITIALIZED = False
        raise RuntimeError(f"No se pudo inicializar MT5: {mt5.last_error()}")
    INITIALIZED = True


def account_payload() -> dict[str, Any] | None:
    info = mt5.account_info()
    return info._asdict() if info else None


def login_payload(body: dict[str, Any]) -> dict[str, Any]:
    """Cambia la cuenta del terminal abierto (demo o real)."""
    login = int(body.get("login", 0) or 0)
    password = str(body.get("password", ""))
    server = str(body.get("server", "")).strip()
    if login <= 0 or not password or not server:
        raise ValueError("Faltan login, contraseña o servidor.")

    if not mt5.login(login, password=password, server=server, timeout=60_000):
        raise RuntimeError(
            f"No se pudo iniciar sesión en {server} con {login}: {mt5.last_error()}"
        )

    return {
        "ok": True,
        "account": account_payload(),
        "terminal": terminal_payload(),
    }


def terminal_payload() -> dict[str, Any] | None:
    info = mt5.terminal_info()
    return info._asdict() if info else None


def symbol_payload(name: str) -> dict[str, Any]:
    """Símbolo con las claves que espera el servidor de Oryon.

    MT5 usa `trade_contract_size`; el cliente habla de `contract_size`, así que
    se normaliza aquí para que el cálculo de tamaño nunca reciba undefined.
    """
    info = mt5.symbol_info(name)
    if info is None:
        raise ValueError(f"Símbolo no encontrado: {name}")
    if not mt5.symbol_select(name, True):
        raise ValueError(f"No se pudo seleccionar el símbolo {name}.")
    tick = mt5.symbol_info_tick(name)
    return {
        "symbol": {
            "name": info.name,
            "description": info.description,
            "path": info.path,
            "trade_mode": int(info.trade_mode),
            "volume_min": float(info.volume_min),
            "volume_max": float(info.volume_max),
            "volume_step": float(info.volume_step),
            "contract_size": float(info.trade_contract_size),
            "digits": int(info.digits),
            "spread": int(info.spread),
            "point": float(info.point),
            "trade_stops_level": int(info.trade_stops_level),
        },
        "tick": tick._asdict() if tick else None,
    }


def positions_payload(
    magic: int | None = None, symbol: str | None = None
) -> list[dict[str, Any]]:
    positions = (
        mt5.positions_get(symbol=symbol) if symbol else mt5.positions_get()
    )
    if positions is None:
        return []
    rows = []
    for position in positions:
        if magic is not None and int(position.magic) != int(magic):
            continue
        rows.append(position._asdict())
    return rows


def normalize_volume(info: Any, volume: float) -> float:
    step = float(info.volume_step) or 0.01
    minimum = float(info.volume_min) or step
    maximum = float(info.volume_max) or volume
    normalized = math.floor(volume / step + 1e-9) * step
    normalized = round(normalized, 8)
    if normalized < minimum:
        return 0.0
    return min(normalized, maximum)


def filling_mode(info: Any, pending: bool = False) -> int:
    mask = int(info.filling_mode)
    if pending:
        return mt5.ORDER_FILLING_RETURN
    if mask & 1:
        return mt5.ORDER_FILLING_FOK
    if mask & 2:
        return mt5.ORDER_FILLING_IOC
    if mask & 4:
        return mt5.ORDER_FILLING_RETURN
    return mt5.ORDER_FILLING_FOK


def round_price(value: float | None, digits: int) -> float:
    if value is None:
        return 0.0
    return round(float(value), int(digits))


def send_market_order(body: dict[str, Any]) -> dict[str, Any]:
    symbol = str(body.get("symbol", "")).strip()
    side = str(body.get("side", "")).lower()
    if not symbol or side not in {"buy", "sell"}:
        raise ValueError("Se esperan symbol y side (buy|sell).")

    info = mt5.symbol_info(symbol)
    if info is None:
        raise ValueError(f"Símbolo no encontrado: {symbol}")
    if not mt5.symbol_select(symbol, True):
        raise ValueError(f"No se pudo seleccionar el símbolo {symbol}.")

    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        raise ValueError(f"Sin precios para {symbol}.")

    volume = normalize_volume(info, float(body.get("volume", 0) or 0))
    if volume <= 0:
        raise ValueError(
            f"Volumen inválido para {symbol}: {body.get('volume')}; "
            f"mínimo {info.volume_min}."
        )

    is_buy = side == "buy"
    price = tick.ask if is_buy else tick.bid
    sl = round_price(body.get("sl"), info.digits) if body.get("sl") else 0.0
    tp = round_price(body.get("tp"), info.digits) if body.get("tp") else 0.0
    magic = int(body.get("magic", 0) or 0)
    comment = str(body.get("comment", "oryon"))[:31]
    deviation = int(body.get("deviation", 20) or 20)

    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": volume,
        "type": mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL,
        "price": price,
        "sl": sl,
        "tp": tp,
        "deviation": deviation,
        "magic": magic,
        "comment": comment,
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": filling_mode(info),
    }

    dry_run = bool(body.get("dryRun")) or DRY_RUN
    if dry_run:
        check = mt5.order_check(request)
        if check is None:
            raise RuntimeError(f"order_check falló: {mt5.last_error()}")
        payload = check._asdict()
        return {
            "ok": check.retcode == 0,
            "dryRun": True,
            "retcode": check.retcode,
            "comment": check.comment,
            "request": request,
            "check": payload,
            "ticket": "",
            "price": price,
            "volume": volume,
        }

    result = mt5.order_send(request)
    if result is None:
        raise RuntimeError(f"order_send falló: {mt5.last_error()}")

    position = None
    if result.retcode == mt5.TRADE_RETCODE_DONE:
        candidates = positions_payload(magic=magic, symbol=symbol)
        position = next(
            (item for item in candidates if item.get("ticket") == result.order),
            None,
        )
        if position is None and candidates:
            position = max(candidates, key=lambda item: item.get("time", 0))

    payload = result._asdict()
    return {
        "ok": result.retcode == mt5.TRADE_RETCODE_DONE,
        "dryRun": False,
        "retcode": result.retcode,
        "comment": result.comment,
        "request": request,
        "result": payload,
        "ticket": str(position["ticket"]) if position else str(result.order),
        "price": float(position["price_open"]) if position else price,
        "volume": float(position["volume"]) if position else volume,
        "position": position,
    }


def close_positions(body: dict[str, Any]) -> dict[str, Any]:
    ticket = body.get("ticket")
    symbol = body.get("symbol")
    magic = body.get("magic")
    targets: list[Any] = []

    if ticket:
        position = mt5.positions_get(ticket=int(ticket))
        if not position:
            raise ValueError(f"No hay posición con ticket {ticket}.")
        targets = [position[0]._asdict()]
    else:
        targets = positions_payload(
            magic=int(magic) if magic is not None else None,
            symbol=str(symbol) if symbol else None,
        )

    if not targets:
        return {"ok": True, "closed": [], "message": "No hay posiciones."}

    closed = []
    for position in targets:
        info = mt5.symbol_info(position["symbol"])
        tick = mt5.symbol_info_tick(position["symbol"])
        if info is None or tick is None:
            closed.append(
                {
                    "ok": False,
                    "ticket": str(position["ticket"]),
                    "error": "sin símbolo o precio",
                }
            )
            continue
        is_buy = int(position["type"]) == mt5.POSITION_TYPE_BUY
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": position["symbol"],
            "volume": position["volume"],
            "type": mt5.ORDER_TYPE_SELL if is_buy else mt5.ORDER_TYPE_BUY,
            "position": position["ticket"],
            "price": tick.bid if is_buy else tick.ask,
            "deviation": int(body.get("deviation", 20) or 20),
            "magic": int(position["magic"]),
            "comment": str(body.get("comment", "oryon close"))[:31],
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": filling_mode(info),
        }
        result = mt5.order_send(request)
        closed.append(
            {
                "ok": bool(result and result.retcode == mt5.TRADE_RETCODE_DONE),
                "ticket": str(position["ticket"]),
                "profit": float(position["profit"]),
                "retcode": int(result.retcode) if result else -1,
                "comment": result.comment if result else str(mt5.last_error()),
                "price": request["price"],
            }
        )

    return {"ok": all(item["ok"] for item in closed), "closed": closed}


def modify_position(body: dict[str, Any]) -> dict[str, Any]:
    ticket = int(body.get("ticket", 0) or 0)
    if not ticket:
        raise ValueError("Falta ticket.")
    position = mt5.positions_get(ticket=ticket)
    if not position:
        raise ValueError(f"No hay posición con ticket {ticket}.")
    symbol = position[0].symbol
    info = mt5.symbol_info(symbol)
    if info is None:
        raise ValueError("Símbolo no disponible.")
    # Si el cuerpo no trae SL o TP, se conserva el nivel actual. Enviar 0
    # borraría la protección de la posición.
    sl_value = body.get("sl")
    tp_value = body.get("tp")
    sl = (
        round_price(float(sl_value), info.digits)
        if sl_value not in (None, 0, 0.0)
        else float(position[0].sl or 0.0)
    )
    tp = (
        round_price(float(tp_value), info.digits)
        if tp_value not in (None, 0, 0.0)
        else float(position[0].tp or 0.0)
    )
    request = {
        "action": mt5.TRADE_ACTION_SLTP,
        "position": ticket,
        "symbol": symbol,
        "sl": sl,
        "tp": tp,
    }
    result = mt5.order_send(request)
    return {
        "ok": bool(result and result.retcode == mt5.TRADE_RETCODE_DONE),
        "retcode": int(result.retcode) if result else -1,
        "comment": result.comment if result else str(mt5.last_error()),
    }


def send_pending_order(body: dict[str, Any]) -> dict[str, Any]:
    """Orden límite para pruebas del puente (no la usa Oryon en vivo)."""
    symbol = str(body.get("symbol", "")).strip()
    side = str(body.get("side", "")).lower()
    price = float(body.get("price", 0) or 0)
    if not symbol or side not in {"buy", "sell"} or price <= 0:
        raise ValueError("Se esperan symbol, side (buy|sell) y price.")
    info = mt5.symbol_info(symbol)
    if info is None:
        raise ValueError(f"Símbolo no encontrado: {symbol}")
    volume = normalize_volume(info, float(body.get("volume", 0) or 0))
    if volume <= 0:
        raise ValueError("Volumen inválido.")
    request = {
        "action": mt5.TRADE_ACTION_PENDING,
        "symbol": symbol,
        "volume": volume,
        "type": mt5.ORDER_TYPE_BUY_LIMIT
        if side == "buy"
        else mt5.ORDER_TYPE_SELL_LIMIT,
        "price": round_price(price, info.digits),
        "magic": int(body.get("magic", 0) or 0),
        "comment": str(body.get("comment", "oryon test"))[:31],
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_RETURN,
    }
    result = mt5.order_send(request)
    return {
        "ok": bool(result and result.retcode == mt5.TRADE_RETCODE_DONE),
        "retcode": int(result.retcode) if result else -1,
        "comment": result.comment if result else str(mt5.last_error()),
        "order": int(result.order) if result else 0,
        "request": request,
    }


def cancel_pending_order(body: dict[str, Any]) -> dict[str, Any]:
    order = int(body.get("order", 0) or 0)
    if not order:
        raise ValueError("Falta order.")
    result = mt5.order_send({"action": mt5.TRADE_ACTION_REMOVE, "order": order})
    return {
        "ok": bool(result and result.retcode == mt5.TRADE_RETCODE_DONE),
        "retcode": int(result.retcode) if result else -1,
        "comment": result.comment if result else str(mt5.last_error()),
    }


def deals_payload(
    magic: int | None, since_ts: float | None, limit: int = 50
) -> list[dict[str, Any]]:
    # Los tiempos de MT5 usan la hora del servidor del bróker, que puede ir
    # varias horas por delante de la hora local. Se consulta una ventana amplia
    # y se filtra después por magic y por la marca de tiempo del cliente.
    now = datetime.now()
    since = (
        now - timedelta(days=7)
        if since_ts is None
        else datetime.fromtimestamp(since_ts) - timedelta(days=1)
    )
    deals = mt5.history_deals_get(since, now + timedelta(days=2))
    if not deals:
        return []
    rows = []
    for deal in deals:
        if magic is not None and int(deal.magic) != int(magic):
            continue
        if since_ts is not None and deal.time < since_ts - 86_400:
            continue
        rows.append(
            {
                "ticket": deal.ticket,
                "order": deal.order,
                "position_id": deal.position_id,
                "time": deal.time,
                "type": deal.type,
                "entry": deal.entry,
                "symbol": deal.symbol,
                "volume": deal.volume,
                "price": deal.price,
                "profit": deal.profit,
                "commission": deal.commission,
                "swap": deal.swap,
                "comment": deal.comment,
                "magic": deal.magic,
            }
        )
    rows.sort(key=lambda item: item["time"], reverse=True)
    return rows[:limit]


def symbols_payload(query: str, limit: int = 50) -> list[dict[str, Any]]:
    symbols = mt5.symbols_get()
    if not symbols:
        return []
    needle = query.strip().upper()
    rows = []
    for symbol in symbols:
        if needle and needle not in symbol.name.upper():
            continue
        rows.append(
            {
                "name": symbol.name,
                "description": symbol.description,
                "path": symbol.path,
                "trade_mode": symbol.trade_mode,
                "volume_min": symbol.volume_min,
                "volume_step": symbol.volume_step,
                "volume_max": symbol.volume_max,
                "contract_size": symbol.trade_contract_size,
                "digits": symbol.digits,
                "spread": symbol.spread,
            }
        )
        if len(rows) >= limit:
            break
    rows.sort(key=lambda item: item["name"])
    return rows


class Handler(BaseHTTPRequestHandler):
    server_version = f"OryonBridge/{VERSION}"

    def _send(self, status: int, payload: Any) -> None:
        if status == 204:
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "http://localhost:3000")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.end_headers()
            return

        body = json.dumps(payload, ensure_ascii=False, default=str).encode(
            "utf-8"
        )
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "http://localhost:3000")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def _authorized(self) -> bool:
        header = self.headers.get("Authorization", "")
        token = header[7:] if header.lower().startswith("bearer ") else ""
        if not token:
            token = self.headers.get("X-Oryon-Token", "")
        return bool(TOKEN) and hmac.compare_digest(token, TOKEN)

    def _body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        if length > 1_000_000:
            raise ValueError("Cuerpo demasiado grande.")
        raw = self.rfile.read(length)
        try:
            value = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError as error:
            raise ValueError(f"JSON inválido: {error}") from error
        if not isinstance(value, dict):
            raise ValueError("Se espera un objeto JSON.")
        return value

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send(204, {})

    def do_GET(self) -> None:  # noqa: N802
        if not self._authorized():
            self._send(401, {"error": "Token inválido."})
            return
        parsed = urlparse(self.path)
        query = parse_qs(parsed.query)
        try:
            with MT5_LOCK:
                ensure_connection()
                if parsed.path == "/health":
                    self._send(
                        200,
                        {
                            "ok": True,
                            "version": VERSION,
                            "mode": MODE,
                            "dryRun": DRY_RUN,
                            "terminal": terminal_payload(),
                            "account": account_payload(),
                            "positions": len(positions_payload()),
                        },
                    )
                elif parsed.path == "/account":
                    self._send(
                        200,
                        {
                            "ok": True,
                            "account": account_payload(),
                            "positions": positions_payload(),
                        },
                    )
                elif parsed.path == "/symbol":
                    name = query.get("name", [""])[0]
                    self._send(200, {"ok": True, **symbol_payload(name)})
                elif parsed.path == "/symbols":
                    self._send(
                        200,
                        {
                            "ok": True,
                            "symbols": symbols_payload(
                                query.get("q", [""])[0],
                                int(query.get("limit", ["50"])[0]),
                            ),
                        },
                    )
                elif parsed.path == "/positions":
                    magic = query.get("magic", [None])[0]
                    self._send(
                        200,
                        {
                            "ok": True,
                            "positions": positions_payload(
                                magic=int(magic) if magic else None,
                                symbol=query.get("symbol", [None])[0],
                            ),
                        },
                    )
                elif parsed.path == "/deals":
                    magic = query.get("magic", [None])[0]
                    since = query.get("since", [None])[0]
                    self._send(
                        200,
                        {
                            "ok": True,
                            "deals": deals_payload(
                                int(magic) if magic else None,
                                float(since) if since else None,
                                int(query.get("limit", ["50"])[0]),
                            ),
                        },
                    )
                else:
                    self._send(404, {"error": "Ruta no encontrada."})
        except Exception as error:  # noqa: BLE001
            self._send(500, {"error": str(error), "lastError": mt5.last_error()})

    def do_POST(self) -> None:  # noqa: N802
        if not self._authorized():
            self._send(401, {"error": "Token inválido."})
            return
        parsed = urlparse(self.path)
        try:
            body = self._body()
            with MT5_LOCK:
                if parsed.path == "/login":
                    global INITIALIZED
                    if MODE == "source":
                        self._send(
                            403,
                            {
                                "error": (
                                    "El puente de origen es de solo lectura: no "
                                    "puede cambiar la cuenta del trader."
                                )
                            },
                        )
                        return
                    if not INITIALIZED:
                        if not mt5.initialize():
                            raise RuntimeError(
                                f"No se pudo inicializar MT5: {mt5.last_error()}"
                            )
                    payload = login_payload(body)
                    INITIALIZED = True
                    self._send(200, payload)
                    return

                ensure_connection()
                if MODE == "source":
                    self._send(
                        403,
                        {
                            "error": (
                                "El puente de origen es de solo lectura: no "
                                "puede operar en la cuenta del trader."
                            )
                        },
                    )
                    return
                if parsed.path == "/order":
                    payload = send_market_order(body)
                elif parsed.path == "/close":
                    payload = close_positions(body)
                elif parsed.path == "/modify":
                    payload = modify_position(body)
                elif parsed.path == "/pending":
                    payload = send_pending_order(body)
                elif parsed.path == "/cancel":
                    payload = cancel_pending_order(body)
                else:
                    self._send(404, {"error": "Ruta no encontrada."})
                    return
            self._send(200, payload)
        except ValueError as error:
            self._send(400, {"error": str(error)})
        except Exception as error:  # noqa: BLE001
            self._send(500, {"error": str(error), "lastError": mt5.last_error()})

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[bridge] {self.address_string()} {fmt % args}", flush=True)


def watch_parent() -> None:
    """Termina si la app que lanzó el puente desaparece.

    Sin esto, cerrar Oryon a la fuerza (o un cuelgue) dejaba procesos `python`
    con la conexión de MT5 abierta y se acumulaban entre arranques. El puente
    se cierra solo en cuanto el proceso que lo lanzó deja de existir.
    """
    raw = os.environ.get("ORYON_BRIDGE_PARENT_PID", "").strip()
    if not raw.isdigit():
        return
    parent = int(raw)

    def alive() -> bool:
        if sys.platform == "win32":
            import ctypes

            handle = ctypes.windll.kernel32.OpenProcess(0x00100000, False, parent)
            if not handle:
                return False
            try:
                # 0x102 es WAIT_TIMEOUT: el proceso sigue vivo.
                return ctypes.windll.kernel32.WaitForSingleObject(handle, 0) == 0x102
            finally:
                ctypes.windll.kernel32.CloseHandle(handle)
        try:
            os.kill(parent, 0)
        except OSError:
            return False
        return True

    def loop() -> None:
        while True:
            time.sleep(3)
            if not alive():
                os._exit(0)

    threading.Thread(target=loop, name="parent-watch", daemon=True).start()


def main() -> None:
    if not TOKEN:
        print(
            "Falta ORYON_BRIDGE_TOKEN. Añade una cadena aleatoria a .env:\n"
            "  ORYON_BRIDGE_TOKEN=...\n"
            "El mismo valor debe estar en Oryon.",
            file=sys.stderr,
        )
        raise SystemExit(1)

    with MT5_LOCK:
        ensure_connection()
        account = account_payload()
        terminal = terminal_payload()

    if not terminal or not terminal.get("connected"):
        print("MT5 no está conectado. Abre el terminal e inicia sesión.", file=sys.stderr)
        raise SystemExit(1)

    print(
        f"Oryon Bridge {VERSION} [{MODE}] en http://{HOST}:{PORT} | "
        f"cuenta {account['login'] if account else '?'} "
        f"({account['server'] if account else '?'}) | "
        f"algo trading {'ON' if terminal.get('trade_allowed') else 'OFF'}",
        flush=True,
    )
    if MODE == "source":
        print(
            "Modo origen: solo lectura. No se pueden enviar órdenes desde aquí.",
            flush=True,
        )
    if DRY_RUN:
        print("Modo dry-run global: no se envían órdenes reales.", flush=True)

    watch_parent()

    # La app puede hacer varias peticiones a la vez (panel, despliegues,
    # Telegram). El backlog por defecto de ThreadingHTTPServer es 5 y con
    # ráfagas devolvía ECONNREFUSED; se amplía para que nunca «no escuche».
    ThreadingHTTPServer.request_queue_size = 128
    ThreadingHTTPServer.allow_reuse_address = True
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        with MT5_LOCK:
            mt5.shutdown()


if __name__ == "__main__":
    main()
