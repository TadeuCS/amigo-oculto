import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Event, Participant } from '../types';
import { getEventByCode, addParticipant, getSessionId, performDraw, markAsViewed, deleteEvent } from '../services/storageService';
import { Button } from '../components/Button';
import { getGiftSuggestions } from '../services/geminiService';

export const EventRoom: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<Event | null>(null);
  
  // Form State
  const [newParticipantName, setNewParticipantName] = useState('');
  const [desiredGift, setDesiredGift] = useState('');
  const [isLoadingAction, setIsLoadingAction] = useState(false);
  
  const [currentUserSession] = useState(getSessionId());
  const [error, setError] = useState('');
  
  // AI State
  const [loadingAI, setLoadingAI] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ idea: string; description: string }>>([]);
  const [selectedGifteeName, setSelectedGifteeName] = useState<string | null>(null);

  // Poll for updates from Supabase
  useEffect(() => {
    if (!code) return;
    
    const fetchEvent = async () => {
      try {
        const data = await getEventByCode(code);
        if (data) {
          setEvent(data);
        } else {
          // If null is returned, event might be deleted or invalid
          // Optional: navigate('/'); 
        }
      } catch (err) {
        console.error(err);
      }
    };

    fetchEvent();
    const interval = setInterval(fetchEvent, 3000); // Poll every 3s
    return () => clearInterval(interval);
  }, [code, navigate]);

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParticipantName.trim() || !code) return;
    setIsLoadingAction(true);
    try {
      const updatedEvent = await addParticipant(code, newParticipantName, desiredGift);
      setEvent(updatedEvent);
      setNewParticipantName('');
      setDesiredGift('');
      setError('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoadingAction(false);
    }
  };

  const handleDraw = async () => {
    if (!code) return;
    if (!window.confirm("Tem certeza? Isso fechará as inscrições e realizará o sorteio.")) return;
    setIsLoadingAction(true);
    try {
      const updatedEvent = await performDraw(code);
      setEvent(updatedEvent);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsLoadingAction(false);
    }
  };

  const handleMarkAsViewed = async () => {
    if (!code || !event) return;
    const myIds = event.participants.filter(p => p.addedBy === currentUserSession).map(p => p.id);
    setIsLoadingAction(true);
    try {
      const updatedEvent = await markAsViewed(code, myIds);
      setEvent(updatedEvent);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingAction(false);
    }
  };

  const generateSummaryText = () => {
    if (!event) return '';
    let text = `*Resultado Amigo Oculto: ${event.description}*\n`;
    text += `Data: ${new Date(event.date).toLocaleDateString()}\n`;
    text += `Valor Mínimo: R$ ${event.minPrice.toFixed(2)}\n\n`;
    
    event.participants.forEach(p => {
      const giftee = event.participants.find(g => g.id === p.gifteeId);
      text += `🎁 *${p.name}* tirou _${giftee?.name || '?'}_`;
      if (giftee?.desiredGift) text += ` (Sugestão: ${giftee.desiredGift})`;
      text += `\n`;
    });
    return text;
  };

  const handleCopySummary = () => {
    const text = generateSummaryText();
    navigator.clipboard.writeText(text);
    alert("Resumo copiado para a área de transferência!");
  };

  const handleExport = () => {
    if (!event) return;
    let md = `# Resultado Amigo Oculto: ${event.description}\n\n`;
    md += `Data: ${new Date(event.date).toLocaleDateString()}\n`;
    md += `Valor Mínimo: R$ ${event.minPrice}\n\n`;
    md += `| Quem tirou (Amigo) | Saiu com | Sugestão de Presente |\n`;
    md += `|---|---|---|\n`;

    event.participants.forEach(p => {
      const giftee = event.participants.find(g => g.id === p.gifteeId);
      md += `| ${p.name} | ${giftee?.name || '?'} | ${giftee?.desiredGift || '-'} |\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultado-${event.code}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteEvent = async () => {
    if (!code) return;
    if (window.confirm("ATENÇÃO: Isso excluirá todos os dados do sorteio permanentemente para todos os usuários. Deseja continuar (LGPD)?")) {
      await deleteEvent(code);
      navigate('/');
    }
  };

  const handleGetIdeas = async (gifteeName: string) => {
    if (!event) return;
    setLoadingAI(true);
    setSelectedGifteeName(gifteeName);
    setSuggestions([]);
    
    try {
      const ideas = await getGiftSuggestions(event.description, event.minPrice, gifteeName);
      setSuggestions(ideas);
    } catch (err) {
      alert("Falha ao obter sugestões da IA.");
    } finally {
      setLoadingAI(false);
    }
  };

  const generateShareText = () => {
    if (!event) return '';
    const shareUrl = window.location.href;
    return `🎁 Olá! Você foi convidado para o Amigo Oculto: *${event.description}*.\n\nAcesse o link abaixo, digite o código do sorteio se solicitado, e cadastre seu nome (ou os nomes de sua família) para participar!\n\n🔗 ${shareUrl}`;
  };

  const handleWhatsAppShare = () => {
    const text = generateShareText();
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleNativeShare = async () => {
    const text = generateShareText();
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Amigo Oculto - ${event?.description}`,
          text: text,
          url: shareUrl,
        });
      } catch (err) {
        console.log('Share dismissed');
      }
    } else {
      navigator.clipboard.writeText(text);
      alert("Link copiado para a área de transferência!");
    }
  };

  if (!event) return <div className="p-8 text-center animate-pulse">Carregando evento...</div>;

  const isCreator = event.creatorId === currentUserSession;
  const myParticipants = event.participants.filter(p => p.addedBy === currentUserSession);
  const myParticipantsAllViewed = myParticipants.length > 0 && myParticipants.every(p => p.hasViewed);
  const allParticipantsInEventViewed = event.participants.length > 0 && event.participants.every(p => p.hasViewed);

  // Find who my participants drew
  const getGifteeFor = (participant: Participant) => {
    if (!participant.gifteeId) return null;
    return event.participants.find(p => p.id === participant.gifteeId);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Header */}
      <div className="bg-primary-600 text-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex justify-between items-start md:items-center flex-col md:flex-row gap-4">
            <div>
              <h1 className="text-3xl font-bold">{event.description}</h1>
              <p className="text-primary-100 mt-1">
                Data: {new Date(event.date).toLocaleDateString()} • Mínimo: R$ {event.minPrice.toFixed(2)}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
               <div className="hidden md:block text-center border-r border-primary-500 pr-3 mr-1">
                 <span className="text-xs text-primary-200 block">CÓDIGO</span>
                 <span className="font-mono text-xl font-bold tracking-widest leading-none">{event.code}</span>
               </div>
               
               <div className="flex gap-2 w-full md:w-auto">
                 {/* WhatsApp Specific Button */}
                 <button 
                  onClick={handleWhatsAppShare}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#25D366] text-white px-4 py-2 rounded-lg font-bold hover:bg-[#20bd5a] transition-colors shadow-sm"
                  title="Compartilhar no WhatsApp"
                 >
                   <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                     <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.592 2.654-.696c1.029.662 2.028 1.014 3.21 1.014 3.179 0 5.769-2.587 5.769-5.766C18.18 8.758 15.63 6.172 12.031 6.172zm0 10.591c-1.01 0-1.921-.304-2.705-.824l-.193-.128-1.503.394.402-1.465-.128-.203c-.538-.855-.821-1.744-.82-2.65 0-2.673 2.175-4.848 4.849-4.848 2.674 0 4.846 2.175 4.846 4.848 0 2.673-2.175 4.851-4.848 4.851z"/>
                     <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                   </svg>
                   WhatsApp
                 </button>

                 {/* Native Share Button */}
                 <button 
                  onClick={handleNativeShare} 
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg font-bold transition-colors shadow-sm backdrop-blur-sm"
                  title="Outras opções de compartilhamento"
                 >
                   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                   Opções
                 </button>
               </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        
        {/* Status Banner */}
        {event.isDrawn ? (
          <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 rounded shadow-sm">
            <p className="font-bold">🎉 O sorteio já foi realizado!</p>
            <p>Confira abaixo quem seus cadastrados tiraram.</p>
          </div>
        ) : (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 p-4 rounded shadow-sm flex justify-between items-center flex-wrap gap-4">
            <div>
              <p className="font-bold">⏳ Aguardando participantes...</p>
              <p className="text-sm">Envie o link via WhatsApp para convidar a família e amigos.</p>
            </div>
            {isCreator && (
              <Button onClick={handleDraw} variant="secondary" isLoading={isLoadingAction}>
                Realizar Sorteio
              </Button>
            )}
          </div>
        )}

        {/* Admin/Organizer Completion Panel */}
        {isCreator && allParticipantsInEventViewed && event.isDrawn && (
           <div className="bg-purple-50 border border-purple-200 rounded-xl p-6 shadow-sm space-y-4 animate-fade-in">
             <div className="flex items-center gap-3">
               <span className="text-2xl">👑</span>
               <div>
                 <h2 className="text-xl font-bold text-purple-900">Painel do Organizador</h2>
                 <p className="text-purple-700 text-sm">Todos os participantes já visualizaram seus amigos secretos!</p>
               </div>
             </div>
             
             <div className="flex flex-col sm:flex-row gap-3 pt-2">
               <Button onClick={handleCopySummary} variant="secondary" className="flex-1 bg-white text-purple-700 border border-purple-200 hover:bg-purple-50">
                 📋 Copiar Resumo
               </Button>
               <Button onClick={handleExport} className="flex-1 bg-purple-600 hover:bg-purple-700">
                 📥 Baixar Resumo (MD)
               </Button>
               <Button onClick={handleDeleteEvent} variant="danger" className="flex-1">
                 🗑️ Apagar Tudo (LGPD)
               </Button>
             </div>
           </div>
        )}

        {/* My Registrations Section */}
        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">Meu Cadastro</h2>
              
              {!event.isDrawn ? (
                <form onSubmit={handleAddParticipant} className="space-y-4 mb-6">
                   {/* Context for the user adding the name */}
                   <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-sm text-blue-800">
                    <p><strong>Evento:</strong> {event.description}</p>
                    <p><strong>Valor Mínimo:</strong> R$ {event.minPrice.toFixed(2)}</p>
                    <p><strong>Data da troca:</strong> {new Date(event.date).toLocaleDateString()}</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Nome do Participante</label>
                    <input
                      type="text"
                      value={newParticipantName}
                      onChange={(e) => setNewParticipantName(e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Ex: João da Silva"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Sugestão de Presente <span className="text-gray-400 font-normal">(Opcional)</span>
                    </label>
                    <input
                      type="text"
                      value={desiredGift}
                      onChange={(e) => setDesiredGift(e.target.value)}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm border p-2 focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Ex: Livro, Camiseta M, Vinho..."
                    />
                    <p className="text-xs text-gray-500 mt-1">Quem tirar este nome verá esta sugestão.</p>
                  </div>

                  <Button type="submit" disabled={!newParticipantName.trim()} isLoading={isLoadingAction} className="w-full">
                    Adicionar Participante
                  </Button>
                  
                  {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </form>
              ) : null}

              {myParticipants.length === 0 ? (
                <p className="text-gray-500 italic text-center py-4">Você ainda não cadastrou ninguém.</p>
              ) : (
                <>
                  {/* Friendly Instruction Banner */}
                  {event.isDrawn && !myParticipantsAllViewed && (
                    <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded shadow-sm mb-6">
                      <div className="flex items-start">
                        <div className="flex-shrink-0">
                          <svg className="h-5 w-5 text-blue-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div className="ml-3">
                          <h3 className="text-sm font-medium text-blue-800">Sorteio Realizado!</h3>
                          <div className="mt-2 text-sm text-blue-700 space-y-2">
                            <p>Veja abaixo quem cada pessoa tirou.</p>
                            <p className="font-bold flex items-center gap-1">
                               <span>📸</span> Tire um print ou anote o resultado!
                            </p>
                            <p>Ao final, clique no botão <span className="font-bold text-blue-900">PRONTO</span> abaixo para confirmar ao organizador que você já salvou seu amigo secreto.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <ul className="space-y-3">
                    {myParticipants.map(p => {
                      const giftee = getGifteeFor(p);
                      return (
                        <li key={p.id} className={`rounded-lg p-3 border shadow-sm transition-colors ${p.hasViewed ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-gray-800">{p.name}</span>
                                {p.hasViewed && (
                                  <span title="Visualizado" className="text-green-600">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                    </svg>
                                  </span>
                                )}
                              </div>
                              {p.desiredGift && (
                                <span className="text-xs text-gray-500 block mt-0.5">
                                  Pediu: {p.desiredGift}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-gray-500 bg-gray-200 px-2 py-1 rounded-full whitespace-nowrap">Seu cadastro</span>
                          </div>
                          
                          {event.isDrawn && giftee && (
                            <div className="mt-3 pt-3 border-t border-gray-200 animate-fade-in bg-white rounded p-2 mt-2">
                              <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Você tirou:</p>
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-xl font-bold text-primary-600">{giftee.name}</span>
                                  {giftee.desiredGift && (
                                    <span title={`Sugestão: ${giftee.desiredGift}`} className="text-pink-500 cursor-help">
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M5 5a3 3 0 015-2.236A3 3 0 0114.83 6H16a2 2 0 110 4h-5V9a1 1 0 10-2 0v1H4a2 2 0 110-4h1.17C5.06 5.687 5 5.35 5 5zm4 1V5a1 1 0 10-1 1h1zm3 0a1 1 0 10-1-1v1h1z" clipRule="evenodd" />
                                        <path d="M9 11H3v5a2 2 0 002 2h4v-7zM11 18h4a2 2 0 002-2v-5h-6v7z" />
                                      </svg>
                                    </span>
                                  )}
                                </div>
                                
                                {giftee.desiredGift && (
                                  <div className="bg-yellow-50 text-yellow-800 text-sm px-2 py-1 rounded border border-yellow-200 inline-block mb-2">
                                    🎁 Sugestão: <strong>{giftee.desiredGift}</strong>
                                  </div>
                                )}

                                <Button 
                                  variant="outline" 
                                  className="text-xs py-1 px-2 w-full mt-1"
                                  onClick={() => handleGetIdeas(giftee.name)}
                                >
                                  💡 Pedir mais dicas para IA
                                </Button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {/* Confirmation Button */}
                  {event.isDrawn && !myParticipantsAllViewed && (
                    <div className="mt-6">
                      <Button onClick={handleMarkAsViewed} isLoading={isLoadingAction} className="w-full text-lg py-3 bg-secondary-600 hover:bg-secondary-700 shadow-lg animate-pulse">
                        ✅ PRONTO (Já anotei!)
                      </Button>
                      <p className="text-center text-xs text-gray-500 mt-2">Clique para confirmar que visualizou</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* All Participants List */}
          <div className="bg-white rounded-xl shadow p-6 h-fit">
            <h2 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">
              Participantes ({event.participants.length})
            </h2>
            <div className="max-h-[400px] overflow-y-auto">
              {event.participants.length === 0 ? (
                <p className="text-gray-500 text-center py-4">Nenhum participante ainda.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {event.participants.map(p => (
                    <li key={p.id} className="py-3 flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 transition-colors ${p.hasViewed ? 'bg-green-100 text-green-700' : 'bg-indigo-100 text-indigo-600'}`}>
                        {p.hasViewed ? '✓' : p.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <span className="text-gray-700 block truncate">{p.name}</span>
                        {p.desiredGift && (
                          <span title={`Sugestão: ${p.desiredGift}`} className="text-pink-500 cursor-help">
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M5 5a3 3 0 015-2.236A3 3 0 0114.83 6H16a2 2 0 110 4h-5V9a1 1 0 10-2 0v1H4a2 2 0 110-4h1.17C5.06 5.687 5 5.35 5 5zm4 1V5a1 1 0 10-1 1h1zm3 0a1 1 0 10-1-1v1h1z" clipRule="evenodd" />
                              <path d="M9 11H3v5a2 2 0 002 2h4v-7zM11 18h4a2 2 0 002-2v-5h-6v7z" />
                            </svg>
                          </span>
                        )}
                      </div>
                      {p.addedBy === currentUserSession && (
                        <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-1 rounded-full shrink-0">Você</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* AI Suggestions Modal/Section */}
        {selectedGifteeName && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm" onClick={() => setSelectedGifteeName(null)}>
            <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-gray-800">
                  Dicas Extras para {selectedGifteeName}
                </h3>
                <button onClick={() => setSelectedGifteeName(null)} className="text-gray-400 hover:text-gray-600">✕</button>
              </div>

              {loadingAI ? (
                <div className="py-12 flex flex-col items-center justify-center text-gray-500">
                  <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full mb-4"></div>
                  <p>Consultando o Gemini AI...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {suggestions.length > 0 ? (
                    suggestions.map((s, idx) => (
                      <div key={idx} className="bg-purple-50 p-4 rounded-lg border border-purple-100">
                        <p className="font-bold text-purple-800">{s.idea}</p>
                        <p className="text-sm text-purple-600 mt-1">{s.description}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500">Nenhuma sugestão encontrada.</p>
                  )}
                </div>
              )}
              
              <div className="mt-6 flex justify-end">
                 <Button variant="outline" onClick={() => setSelectedGifteeName(null)}>Fechar</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};