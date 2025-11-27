import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { EventRoom } from './pages/EventRoom';

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/event/:code" element={<EventRoom />} />
      </Routes>
    </HashRouter>
  );
}

export default App;