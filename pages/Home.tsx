import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createEvent, getEventByCode } from '../services/storageService';
import { Button } from '../components/Button';

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'initial' | 'create' | 'join'>('initial');
  
  // Create Form State
  const [newCode, setNewCode] = useState('');
  const [description, setDescription] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [date, setDate] = useState('');
  const [createError, setCreateError] = useState('');
  const [loading, setLoading] = useState(false);

  // Join Form State
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setLoading(true);
    try {
      if (!newCode || !description || !minPrice || !date) {
        setCreateError("Todos os campos são obrigatórios.");
        return;
      }
      await createEvent(newCode, description, Number(minPrice), date);
      navigate(`/event/${newCode}`);
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    setLoading(true);
    try {
      const event = await getEventByCode(joinCode);
      if (event) {
        navigate(`/event/${joinCode}`);
      } else {
        setJoinError("Sorteio não encontrado com este código.");
      }
    } catch (err) {
      setJoinError("Erro ao buscar sorteio.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-primary-600 to-primary-700">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-primary-600 mb-2">🎁 Amigo Secreto</h1>
          <p className="text-gray-500">Organize ou participe de forma fácil.</p>
        </div>

        {mode === 'initial' && (
          <div className="space-y-4">
            <Button onClick={() => setMode('create')} className="w-full text-lg py-4">
              Criar Novo Sorteio
            </Button>
            <Button onClick={() => setMode('join')} variant="outline" className="w-full text-lg py-4">
              Já tenho um Código
            </Button>
          </div>
        )}

        {mode === 'create' && (
          <form onSubmit={handleCreate} className="space-y-4 animate-fade-in">
            <div>
              <label className="block text-sm font-medium text-gray-700">Código do Sorteio (ex: 100)</label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                placeholder="Digite um código único"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Descrição / Família</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                placeholder="Ex: Família Silva - Natal 2024"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Valor Mínimo (R$)</label>
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                  placeholder="50.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Data do Evento</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                />
              </div>
            </div>
            {createError && <p className="text-red-500 text-sm">{createError}</p>}
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="danger" disabled={loading} onClick={() => setMode('initial')} className="flex-1">Voltar</Button>
              <Button type="submit" isLoading={loading} className="flex-1">Criar</Button>
            </div>
          </form>
        )}

        {mode === 'join' && (
          <form onSubmit={handleJoin} className="space-y-4 animate-fade-in">
            <div>
              <label className="block text-sm font-medium text-gray-700">Informe o Código</label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 border p-2"
                placeholder="Ex: 100"
              />
            </div>
            {joinError && <p className="text-red-500 text-sm">{joinError}</p>}
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="danger" disabled={loading} onClick={() => setMode('initial')} className="flex-1">Voltar</Button>
              <Button type="submit" isLoading={loading} className="flex-1">Acessar</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};