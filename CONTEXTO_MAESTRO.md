# Contexto Maestro: AgenteWhats · NexIA

## 1. Propósito del Proyecto
Plataforma multi-cliente (multi-tenant) para gestionar agentes de IA en WhatsApp Cloud API impulsados por **Claude Haiku (Anthropic)**, con memoria conversacional en **Supabase**, agendamiento automático en **Google Calendar** y **Panel Maestro Web** para controlar agendas, prompts y simulaciones.

## 2. Arquitectura Técnica (`C:\Proyectos\agenteWhats`)
* **Backend & Panel:** Node.js (ES Modules) + Express + HTML/JS nativo (`src/server.js`, `src/routes/api.js`, `src/panel/index.html`).
* **Cerebro IA:** Anthropic SDK (`@anthropic-ai/sdk`, modelo `claude-haiku-4-5-20251001`) con *Tool Calling* para `consultar_disponibilidad` y `agendar_cita` (`src/services/claudeAgent.js`). Incluye modo simulación gratuito cuando `ANTHROPIC_API_KEY` no tiene saldo cargado.
* **Google Calendar:** Googleapis JWT (`src/services/calendar.js`) usando `google-credentials.json` (Cuenta de Servicio `nexia-calendar@https://gserviceaccount.com`).
* **Base de Datos (Supabase proyecto `qwzovqkdcpajczsdjgwu`):**
  * `clientes_bot`: Configuración por negocio, prompt, PDF catálogo, `calendar_enabled`, `google_calendar_id` y credenciales de Meta WhatsApp.
  * `mensajes_bot`: Historial conversacional por usuario (últimos 10 turnos).
  * `citas_bot`: Registro de citas confirmadas con `google_event_id`.
* **Acceso Panel Maestro (`http://localhost:3000`):** PIN `Matalis12`.

## 3. Pasos pendientes al pasar a Producción
1. Recargar saldo mínimo ($5 USD) en Anthropic Console y pegar `ANTHROPIC_API_KEY` en `.env`.
2. Esperar liberación de seguridad en Meta Developers para conectar el Webhook `/api/webhook` con `WHATSAPP_VERIFY_TOKEN=nexia_verify_2026`.
3. Desplegar el servidor Node.js en Railway, Render o VPS con HTTPS para recibir webhooks públicos de Meta.
