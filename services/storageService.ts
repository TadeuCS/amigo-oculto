import { Event, Participant } from '../types';
import { supabase } from './client';

// --- MÉTODOS AUXILIARES ---

export const getSessionId = (): string => {
  // Gera um ID único por sessão usando UUID e mantém no localStorage
  const storageKey = 'amigo-secreto-session-id';
  let sessionId = localStorage.getItem(storageKey);
  
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem(storageKey, sessionId);
  }
  
  return sessionId;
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

// --- MÉTODOS PRINCIPAIS ---

export const getEventByCode = async (code: string): Promise<Event | null> => {
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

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
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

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
}

export const addParticipant = async (code: string, name: string, desiredGift?: string): Promise<Event> => {
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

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
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

  const event = await getEventByCode(code);
  if (!event) throw new Error('Evento não encontrado.');
  if (event.participants.length < 2) throw new Error('É necessário pelo menos 2 participantes.');

  const participants = [...event.participants];
  const ids = participants.map(p => p.id);

  // Keep shuffling until we find a valid draw (no one with themselves)
  let validDraw = false;
  let attempts = 0;
  const maxAttempts = 100;

  while (!validDraw && attempts < maxAttempts) {
    attempts++;
    
    // Fisher-Yates shuffle
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }

    // Validate: no one should draw themselves
    validDraw = true;
    for (let i = 0; i < ids.length; i++) {
      const giverId = ids[i];
      const receiverId = ids[(i + 1) % ids.length];
      
      // If someone gets themselves, this draw is invalid
      if (giverId === receiverId) {
        validDraw = false;
        break;
      }
    }
  }

  if (!validDraw) {
    throw new Error('Não foi possível gerar um sorteio válido após múltiplas tentativas. Tente novamente.');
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
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

  if (participantIds.length === 0) return (await getEventByCode(code)) as Event;

  const { error } = await supabase
    .from('participants')
    .update({ has_viewed: true })
    .in('id', participantIds);

  if (error) console.error(error);

  return (await getEventByCode(code)) as Event;
};

export const deleteEvent = async (code: string) => {
  if (!supabase) {
    throw new Error('Supabase não foi configurado. Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_KEY no arquivo .env');
  }

  await supabase.from('events').delete().eq('code', code);
};