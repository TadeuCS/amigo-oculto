# Amigo Oculto - AI Agent Instructions

## Project Overview

**Amigo Secreto (Secret Santa)** is a React/TypeScript web app for organizing gift exchanges. It combines HashRouter-based SPA routing with Supabase real-time data sync and localStorage fallback.

**Key Technologies:** React 18, TypeScript, Vite, Supabase, React Router v6, Tailwind CSS

## Architecture

### Component Structure
- **`App.tsx`**: Root router (HashRouter for two-route SPA)
- **`pages/Home.tsx`**: Initial UX - create or join event (modal workflow with `mode` state)
- **`pages/EventRoom.tsx`**: Main collaborative workspace - add participants, perform draws, view results
- **`components/Button.tsx`**: Reusable styled button with loading spinner support

### Data Flow
1. **Events** & **Participants** live in Supabase or localStorage (graceful fallback)
2. **Session IDs** (`getSessionId()`) track users across page reloads (no auth system)
3. **EventRoom** polls Supabase every 3s for real-time updates in `useEffect`
4. **Draw Algorithm**: `performDraw()` implements Secret Santa logic (each participant assigned a giftee)

### Service Layer (`services/`)
- **`client.ts`**: Supabase initialization with env var validation (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`)
- **`storageService.ts`**: All DB operations (CRUD for events/participants, draw logic)
  - DB schema mapping: snake_case (DB) ↔ camelCase (TypeScript interface)
  - All async functions throw descriptive errors if Supabase unconfigured

## Critical Developer Workflows

### Local Development
```bash
npm install
npm run dev  # Vite dev server on http://localhost:5173
```

### Build & Deployment
```bash
npm run build   # Runs `tsc && vite build` → dist/
npm run preview # Preview production build locally
```

### Environment Setup
Create `.env` (or `.env.local`) with Supabase credentials from [supabase.co](https://supabase.co):
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your_anon_key
```
Without these, app degrades to localStorage-only mode (single browser only).

## Code Patterns & Conventions

### State Management
- **React hooks** only—no Redux/Context (simple app scope)
- Form state managed per-page (`useState` for inputs, error messages, loading flags)
- `currentUserSession` derived once per page load via `getSessionId()` and stored in state

### Async Patterns
- All service functions are `async` and throw on error
- Components wrap service calls in try/catch blocks with error state display
- **Polling pattern in EventRoom**: 3-second interval fetch in `useEffect` for real-time participant updates

### Styling
- **Tailwind CSS** with custom colors (e.g., `primary-600`, `secondary-500`)
- Button variants implemented in `Button.tsx` (primary/secondary/outline/danger)
- Responsive grid layout in Home (grid-cols-2 for mobile)

### Type Safety
- **Strict TypeScript** (`tsconfig.json`: `"strict": true`)
- Interfaces in `types.ts`: `Event`, `Participant`, `GiftSuggestion` + Vite env types
- DB mapping functions in storageService (`mapEventFromDB`, `mapParticipantFromDB`) handle null safety

## Integration Points & External Dependencies

### Supabase
- **Tables**: `events`, `participants` (referenced in `getEventByCode`, `addParticipant`, `performDraw`)
- **Key columns**: 
  - events: `code` (PK), `is_drawn`, `creator_id`, `min_price`, `date`
  - participants: `id`, `event_code` (FK), `giftee_id` (self-reference), `added_by` (session ID)
- **Graceful degradation**: If `supabase` is null, functions throw error with setup instructions

### URL & Sharing
- **Routing**: Hash-based (`#/event/:code`) for static hosting
- **Share features**: WhatsApp deep-link (`api.whatsapp.com`), native Share API, clipboard fallback
- **Export**: Markdown file download for event results

## Common Tasks & Quick Patterns

### Adding a Participant
```tsx
// In EventRoom.tsx handleAddParticipant
const updatedEvent = await addParticipant(code, name, desiredGift);
setEvent(updatedEvent); // Poll updates setEvent automatically, but manual update for immediate UI
```

### Performing the Draw
```tsx
// Requires confirmation dialog
const updatedEvent = await performDraw(code); // Assigns giftee_id to all participants
```

### Reading Results  
```tsx
const giftee = event.participants.find(p => p.id === participant.gifteeId);
```

### Handling Errors
- Service errors are thrown and caught in component try/catch
- Display user-friendly messages in `setError()` state
- Example: "Supabase não foi configurado. Configure as variáveis..."

## Project-Specific Quirks

1. **No login system**: User identity = session UUID, persisted per component lifecycle
2. **Optimistic updates**: Forms update UI immediately, then refetch from server
3. **Participant ownership**: Tracked via `addedBy` (creator session ID), not true user accounts
4. **Draw immutability**: Once `is_drawn=true`, results locked (no re-draw feature in UI)
5. **Markdown export**: Event results downloadable as `.md` for external sharing
