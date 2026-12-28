@AGENTS.md

## Ramas y deploy (repo `torneAR-web`)

- **Ramas (D-58, desde el 27/09/2026), igual que en el repo de la app:** `develop` es donde se trabaja y `main` es producción. Vercel despliega a producción (`tornear.vercel.app`) cada merge a `main`.
- Features y fixes en `feature/<nombre>` o `fix/<nombre>`, **desde `develop`** y con PR **hacia `develop`**. Para publicar: PR `develop → main` con merge commit. Cada push de rama (incluida `develop`) genera una Preview Deployment, protegida con el login de Vercel (curl y los crawlers reciben un 302 al SSO).
- La rama por defecto de GitHub sigue siendo `main` a propósito: no se cambió para no arriesgar la rama de producción de Vercel. Al abrir un PR, elegir `develop` como base.
- Las RPCs `dashboard_*` **no** se versionan acá: sus migraciones viven en `tornear/supabase/migrations/`. Si un panel usa una RPC nueva, la migración se aplica **antes** del merge a `main`; si no, el panel muestra el error de carga en producción. `types/supabase.ts` de este repo se actualiza a mano con la firma nueva.
- Rutas de las que la app 1.0.0 depende en runtime y que un deploy no puede romper: `/.well-known/apple-app-site-association`, `/.well-known/assetlinks.json`, `/i/[username]`, `/legal/tyc`, `/legal/privacidad`, `/api/og/[template]`.

## Panel del organizador (`/organizador`)

- Es el panel de torneos de la app, para la computadora. Vive en `app/organizador/` y `components/organizer/`, aparte del dashboard de administración. Plan y etapas: `../mvps/2-en-trabajo/01-torneos/plan-web-organizador.md`.
- `lib/torneos/{tournament-helpers,tournaments-api,schemas,match-sheet,auth-error-messages,tournament-link,shield-presets}.ts` y `types/tornear-app.ts` son **copias** de la app: no se editan acá. Se cambian en `../tornear` y se corre `node scripts/sync-torneos.mjs`; `npm test` falla si quedaron viejas.
- Usa un cliente de Supabase del navegador (`lib/torneos/client.ts`) con la clave pública. Los permisos los deciden las funciones de la base, no la web.
- El fixture se arma en `fechas/armar`. Un equipo recién sumado se ve en la zona A pero en la base no tiene zona: la pantalla se la guarda antes de llamar a `generate_league_fixture`.
- El color del torneo (`accent_color`) tiñe el panel y las placas: `lib/torneos/theme.ts` arma la paleta con la misma luminancia que la de `globals.css`. Si se cambia un color de cancha en el CSS, cambiarlo también ahí (lo controla `npm test`).
- Para probar contra la base local, pasar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en la terminal al correr `next dev`.
