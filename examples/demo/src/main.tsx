import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Iris } from 'iris-assistant';
import { assistantMenu, assistantTarget, available, httpTransport } from 'iris-assistant/core';
import 'iris-assistant/style.css';
import './demo.css';

const transport = httpTransport();
const NOTES = [
  { title: 'Trip to Lisbon', note: 'Flights, the tram, pastéis' },
  { title: 'Groceries', note: 'Milk, bread, apples' },
  { title: 'Book list', note: 'Piranesi, Klara and the Sun' },
  { title: 'Gift ideas', note: 'For Mira’s birthday' },
];
const TEXT =
  'Trip to Lisbon\n\nDay 1 — land at noon, tram 28 up to Alfama, sunset at Miradouro da Graça.\nDay 2 — Belém: the tower, the monastery and pastéis de nata while they are warm.\nDay 3 — Sintra by train, Pena Palace early before the crowds.';

function More() {
  const [open, setOpen] = useState(false);
  useEffect(() => assistantMenu('more')(setOpen), []);
  return (
    <div className="menu">
      <button ref={assistantTarget('more')} onClick={() => setOpen(!open)}>
        More ▾
      </button>
      {open && (
        <div className="menu-items">
          <button ref={assistantTarget('export')}>Export as Markdown</button>
          <button ref={assistantTarget('delete')}>Delete note</button>
        </div>
      )}
    </div>
  );
}

function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => void available().then(setReady), []);
  return (
    <div className="app">
      <aside>
        <div className="brand">
          Notes<span>.</span>
        </div>
        <button className="primary" ref={assistantTarget('new-note')}>
          + New note
        </button>
        <input ref={assistantTarget('search')} placeholder="Search notes" />
        <ul ref={assistantTarget('note-list')}>
          {NOTES.map((item, index) => (
            <li key={item.title} className={index === 0 ? 'active' : undefined}>
              {item.title}
              <small>{item.note}</small>
            </li>
          ))}
        </ul>
        {ready && (
          <Iris
            transport={transport}
            menuOf={(target) => (['export', 'delete'].includes(target) ? 'more' : undefined)}
          />
        )}
      </aside>
      <main>
        <header>
          <div>
            <h1>Trip to Lisbon</h1>
            <p>Edited just now · saved</p>
          </div>
          <More />
        </header>
        <textarea ref={assistantTarget('editor')} defaultValue={TEXT} />
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
