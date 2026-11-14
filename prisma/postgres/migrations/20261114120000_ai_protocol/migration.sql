-- Dialecto de la API de IA que ha conectado el usuario.
ALTER TABLE "User" ADD COLUMN "aiProtocol" TEXT NOT NULL DEFAULT 'openai';
