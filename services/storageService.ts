import { Event, Participant } from '../types';
import { supabase } from './client';

const SESSION_KEY = 'amigo_secreto_user_id';
const LOCAL_STORAGE_KEY = 'amigo_secreto_data_v2';

// --- MÉTODOS AUXILIARES ---

export const getSessionId = (): string => {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = Math.random().toString(36).substring(2, 15);
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
};

// Mapeamento DB -> Interface Typescript
const mapEventFromDB = (data: any, participantsData: any[]): Event => {
  return {
    code: data.code,
    description: data.description,
    minPrice: Number(data.min_price),
    date: data.date,
    isDrawn: data.is_drawn,
    creatorId: data.creator_id,
    participants: participantsData.map(mapParticipantFromDB)
  };
};

const mapParticipantFromDB = (p: any): Participant => {
  return {
    id: p.id,
    name: p.name,
    addedBy: p.added_by,
    gifteeId: p.giftee_id,
    desiredGift: p.desired_gift,
    hasViewed: p.has_viewed
  };
};

// --- LOCAL STORAGE HELPERS (FALLBACK) ---

const getLocalEvents = (): Record<string, Event> => {
  const data = localStorage.getItem(LOCAL_STORAGE_KEY);
  return data ? JSON.parse(data) : {};
};

const saveLocalEvents = (events: Record<string, Event>) => {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(events));
};

// --- MÉTODOS PRINCIPAIS ---

export const getEventByCode = async (code: string): Promise<Event | null> => {
  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    return events[code] || null;
  }

  // MODO SUPABASE
  const { data: eventData, error: eventError } = await supabase
    .from('events')
    .select('*')
    .eq('code', code)
    .single();

  if (eventError || !eventData) return null;

  const { data: participantsData, error: partError } = await supabase
    .from('participants')
    .select('*')
    .eq('event_code', code);

  if (partError) return null;

  return mapEventFromDB(eventData, participantsData || []);
};

export const createEvent = async (code: string, description: string, minPrice: number, date: string): Promise<Event> => {
  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    if (events[code]) throw new Error('Já existe um evento com este código (Local).');
    
    const newEvent: Event = {
      code,
      description,
      minPrice,
      date,
      isDrawn: false,
      creatorId: getSessionId(),
      participants: []
    };
    
    events[code] = newEvent;
    saveLocalEvents(events);
    return newEvent;
  }

  // MODO SUPABASE
  const exists = await getEventByCode(code);
  if (exists) {
    throw new Error('Já existe um evento com este código.');
  }

  const { data, error } = await supabase
    .from('events')
    .insert([
      {
        code,
        description,
        min_price: minPrice,
        date,
        is_drawn: false,
        creator_id: getSessionId()
      }
    ])
    .select()
    .single();

  if (error) throw new Error(error.message);

  return {
    code: data.code,
    description: data.description,
    minPrice: Number(data.min_price),
    date: data.date,
    isDrawn: data.is_drawn,
    creatorId: data.creator_id,
    participants: []
  };
};

export const addParticipant = async (code: string, name: string, desiredGift?: string): Promise<Event> => {
  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    const event = events[code];
    if (!event) throw new Error('Evento não encontrado.');
    if (event.isDrawn) throw new Error('O sorteio já foi realizado.');

    const newParticipant: Participant = {
      id: crypto.randomUUID(),
      name,
      addedBy: getSessionId(),
      desiredGift,
      hasViewed: false
    };

    event.participants.push(newParticipant);
    saveLocalEvents(events);
    return event;
  }

  // MODO SUPABASE
  const event = await getEventByCode(code);
  if (!event) throw new Error('Evento não encontrado.');
  if (event.isDrawn) throw new Error('O sorteio já foi realizado.');

  const { error } = await supabase
    .from('participants')
    .insert([
      {
        event_code: code,
        name,
        added_by: getSessionId(),
        desired_gift: desiredGift || null,
        has_viewed: false
      }
    ]);

  if (error) throw new Error(error.message);

  return (await getEventByCode(code)) as Event;
};

export const performDraw = async (code: string): Promise<Event> => {
  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    const event = events[code];
    if (!event) throw new Error('Evento não encontrado.');
    if (event.participants.length < 2) throw new Error('É necessário pelo menos 2 participantes.');

    const ids = event.participants.map(p => p.id);
    // Shuffle logic
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }

    // Assign
    event.participants.forEach(p => {
      const myIndex = ids.indexOf(p.id);
      const receiverId = ids[(myIndex + 1) % ids.length];
      p.gifteeId = receiverId;
    });

    event.isDrawn = true;
    saveLocalEvents(events);
    return event;
  }

  // MODO SUPABASE
  const event = await getEventByCode(code);
  if (!event) throw new Error('Evento não encontrado.');
  if (event.participants.length < 2) throw new Error('É necessário pelo menos 2 participantes.');

  const participants = [...event.participants];
  const ids = participants.map(p => p.id);

  // Shuffle
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }

  // Create updates
  const updates = [];
  for (let i = 0; i < ids.length; i++) {
    const giverId = ids[i];
    const receiverId = ids[(i + 1) % ids.length];
    updates.push(
      supabase.from('participants').update({ giftee_id: receiverId }).eq('id', giverId)
    );
  }

  await Promise.all(updates);

  // Mark event as drawn
  await supabase.from('events').update({ is_drawn: true }).eq('code', code);

  return (await getEventByCode(code)) as Event;
};

export const markAsViewed = async (code: string, participantIds: string[]): Promise<Event> => {
  if (participantIds.length === 0) return (await getEventByCode(code)) as Event;

  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    const event = events[code];
    if (event) {
      event.participants.forEach(p => {
        if (participantIds.includes(p.id)) {
          p.hasViewed = true;
        }
      });
      saveLocalEvents(events);
    }
    return event;
  }

  // MODO SUPABASE
  const { error } = await supabase
    .from('participants')
    .update({ has_viewed: true })
    .in('id', participantIds);

  if (error) console.error(error);

  return (await getEventByCode(code)) as Event;
};

export const deleteEvent = async (code: string) => {
  // MODO LOCAL STORAGE
  if (!supabase) {
    const events = getLocalEvents();
    delete events[code];
    saveLocalEvents(events);
    return;
  }

  // MODO SUPABASE
  await supabase.from('events').delete().eq('code', code);
};