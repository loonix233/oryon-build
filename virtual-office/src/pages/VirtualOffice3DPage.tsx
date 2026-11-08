'use client';

import { VirtualOffice3D } from '@/components/3d/VirtualOffice3D';
import { OfficeOverlay } from '@/components/office/OfficeOverlay';
import { useOffice3DStore } from '@/stores/office3d';
import { useEffect, useState } from 'react';

export function VirtualOffice3DPage() {
  const { setAvatar } = useOffice3DStore();
  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    // Set random avatar color on load
    const colors = ['#10b981', '#ef4444', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#22c55e'];
    setAvatar({
      name: `Trader${Math.floor(Math.random() * 9999)}`,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }, [setAvatar]);

  const handleWelcomeClose = () => {
    setShowWelcome(false);
    // Sin pointer lock automático: la capa de empresa (dock, paneles, NPCs)
    // necesita el cursor. El usuario bloquea el ratón al hacer clic en el canvas.
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh', overflow: 'hidden' }}>
      <VirtualOffice3D />
      <OfficeOverlay />

      {/* Welcome Modal */}
      {showWelcome && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 15, 26, 0.98)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            padding: 24,
          }}
        >
          <div style={{
            maxWidth: 500,
            textAlign: 'center',
            animation: 'fadeIn 0.5s ease-out',
          }}>
            <div style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: 'clamp(2rem, 6vw, 4rem)',
              fontWeight: '700',
              background: 'linear-gradient(135deg, #10b981, #34d399, #10b981)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: 8,
            }}>
              ORYON
            </div>
            <div style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '1rem',
              color: '#64748b',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              marginBottom: 32,
            }}>
              Virtual Software Company
            </div>

            <div style={{
              textAlign: 'left',
              background: 'rgba(15, 23, 42, 0.8)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: 24,
            }}>
              <h3 style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '0.75rem',
                fontWeight: '600',
                color: '#22c55e',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                <span style={{ width: 8, height: 8, background: '#22c55e', borderRadius: '50%' }} />
                CONTROLS
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '12px',
                fontSize: '0.85rem',
                lineHeight: 1.8,
                color: '#94a3b8',
                fontFamily: 'system-ui, sans-serif',
              }}>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>WASD</kbd> Move</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>Mouse</kbd> Look around</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>Click</kbd> Lock pointer</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>ESC</kbd> Unlock pointer</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>L/T/S/B/M/A/R</kbd> Quick teleport</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>TAB</kbd> Toggle UI</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>M</kbd> Toggle minimap</div>
                <div><kbd style={{ background: 'rgba(34, 197, 94, 0.2)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'inherit', color: '#22c55e' }}>SPACE</kbd> Up / SHIFT Down</div>
              </div>
            </div>

            <div style={{
              textAlign: 'left',
              background: 'rgba(15, 23, 42, 0.8)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '12px',
              padding: '24px',
              marginBottom: 24,
            }}>
              <h3 style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '0.75rem',
                fontWeight: '600',
                color: '#f59e0b',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                <span style={{ width: 8, height: 8, background: '#f59e0b', borderRadius: '50%' }} />
                ROOMS
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px',
                fontSize: '0.8rem',
                lineHeight: 1.7,
                color: '#94a3b8',
                fontFamily: 'system-ui, sans-serif',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: '50%' }} />
                  <span>Lobby</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#ef4444', borderRadius: '50%' }} />
                  <span>Trading Floor</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#8b5cf6', borderRadius: '50%' }} />
                  <span>Strategy Lab</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#f59e0b', borderRadius: '50%' }} />
                  <span>Builder Studio</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#06b6d4', borderRadius: '50%' }} />
                  <span>Meeting Room</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#ec4899', borderRadius: '50%' }} />
                  <span>AI Assistant</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 10, height: 10, background: '#22c55e', borderRadius: '50%' }} />
                  <span>Rooftop</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleWelcomeClose}
              style={{
                padding: '14px 48px',
                fontFamily: '"JetBrains Mono", monospace',
                fontSize: '0.9rem',
                fontWeight: '600',
                color: '#0a0f1a',
                background: 'linear-gradient(135deg, #10b981, #34d399)',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                transition: 'all 0.2s ease',
                boxShadow: '0 4 20px rgba(16, 185, 129, 0.4)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 8 30px rgba(16, 185, 129, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4 20px rgba(16, 185, 129, 0.4)';
              }}
            >
              Enter Office
            </button>

            <p style={{
              marginTop: 16,
              fontSize: '0.75rem',
              color: '#475569',
              fontFamily: 'system-ui, sans-serif',
            }}>
              Click on screens or walk up to an employee to work with them. Use the dock (top right) for the team, Sprint Studio, the markets desk and the model matrix.
            </p>
          </div>

          <style>{`
            @keyframes fadeIn {
              from { opacity: 0; transform: translateY(20px); }
              to { opacity: 1; transform: translateY(0); }
            }
            kbd {
              font-family: inherit;
            }
          `}</style>
        </div>
      )}
    </div>
  );
}