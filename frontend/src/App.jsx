import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';
import { useMatchSocket } from './hooks/useMatchSocket';
import Scoreboard from './components/Scoreboard';
import AdminBallForm from './components/AdminBallForm';
import './styles.css';

const MATCH_ID = 'demo';

export default function App() {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chat, setChat] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [token, setToken] = useState(() => localStorage.getItem('kb_token') || '');
  const [user, setUser] = useState(null);
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [authMode, setAuthMode] = useState('login');
  const [chatInput, setChatInput] = useState('');
  const [pred, setPred] = useState({ over_num: 1, predicted_runs: 8, predicted_wicket: false });
  const [notice, setNotice] = useState('');

  const loadMatch = useCallback(async () => {
    const [mData, cData, lData] = await Promise.all([
      apiRequest(`/api/matches/${MATCH_ID}`),
      apiRequest(`/api/matches/${MATCH_ID}/chat`).catch(() => ({ messages: [] })),
      apiRequest(`/api/matches/${MATCH_ID}/leaderboard`).catch(() => ({ leaderboard: [] })),
    ]);
    setMatch(mData.match);
    setBalls(mData.recentBalls || []);
    setChat(cData.messages || []);
    setLeaderboard(Array.isArray(lData.leaderboard) ? lData.leaderboard : []);
  }, []);

  useEffect(() => {
    loadMatch().catch((e) => setNotice(e.message));
  }, [loadMatch]);

  useEffect(() => {
    if (!token) return setUser(null);
    apiRequest('/api/auth/me', { token })
      .then((d) => setUser(d.user))
      .catch(() => {
        localStorage.removeItem('kb_token');
        setToken('');
      });
  }, [token]);

  const wsStatus = useMatchSocket(MATCH_ID, (event) => {
    if (event.type === 'ball_update') {
      setMatch(event.match);
      setBalls((prev) => [...prev.slice(-29), event.ball]);
    } else if (event.type === 'chat_message') {
      setChat((prev) => [...prev.slice(-49), event.message]);
    }
  });

  async function handleAuth(e) {
    e.preventDefault();
    setNotice('');
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const data = await apiRequest(endpoint, { method: 'POST', body: authForm });
    localStorage.setItem('kb_token', data.token);
    setToken(data.token);
    setUser(data.user);
  }

  async function handleChatSend(e) {
    e.preventDefault();
    if (!chatInput.trim() || !token) return;
    await apiRequest(`/api/matches/${MATCH_ID}/chat`, {
      method: 'POST',
      token,
      body: { message: chatInput.trim() },
    });
    setChatInput('');
  }

  async function handlePrediction(e) {
    e.preventDefault();
    if (!token) return;
    await apiRequest(`/api/matches/${MATCH_ID}/predictions`, {
      method: 'POST',
      token,
      body: {
        over_num: Number(pred.over_num),
        predicted_runs: Number(pred.predicted_runs),
        predicted_wicket: Boolean(pred.predicted_wicket),
      },
    });
    setNotice('Prediction saved.');
    loadMatch();
  }

  return (
    <div className="app">
      <header className="topbar">
        <strong>Krikbuzz Live</strong>
        {user ? (
          <div className="row">
            <span>{user.name} ({user.role})</span>
            <button onClick={() => { localStorage.removeItem('kb_token'); setToken(''); }}>Logout</button>
          </div>
        ) : (
          <form className="row" onSubmit={handleAuth}>
            {authMode === 'register' && (
              <input placeholder="Name" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} required />
            )}
            <input type="email" placeholder="Email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} required />
            <input type="password" placeholder="Password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} required />
            <button type="submit">{authMode === 'login' ? 'Login' : 'Register'}</button>
            <button type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
              {authMode === 'login' ? 'Sign up' : 'Login'}
            </button>
          </form>
        )}
      </header>

      {notice && <div className="notice">{notice}</div>}
      <Scoreboard match={match} wsStatus={wsStatus} />

      <main className="layout">
        <div className="col-main">
          {user?.role === 'admin' && (
            <AdminBallForm matchId={MATCH_ID} lastSeq={match?.last_seq} token={token} onIngested={loadMatch} />
          )}

          <section className="card">
            <h3>Ball-by-Ball Commentary</h3>
            <ul className="feed">
              {[...balls].reverse().map((b) => (
                <li key={b.id || b.seq}>
                  <strong>{b.over_num}.{b.ball_num}</strong> — {b.bowler} to {b.batsman}:{' '}
                  <span>{b.is_wicket ? 'WICKET!' : `${b.runs + b.extras} runs`}</span>
                  {b.commentary && <p>{b.commentary}</p>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="col-side">
          <section className="card">
            <h3>Over Prediction</h3>
            <form className="row wrap" onSubmit={handlePrediction}>
              <input type="number" min="0" max="50" value={pred.over_num} onChange={(e) => setPred({ ...pred, over_num: e.target.value })} />
              <input type="number" min="0" max="36" value={pred.predicted_runs} onChange={(e) => setPred({ ...pred, predicted_runs: e.target.value })} />
              <label className="check">
                <input type="checkbox" checked={pred.predicted_wicket} onChange={(e) => setPred({ ...pred, predicted_wicket: e.target.checked })} />
                Wicket
              </label>
              <button disabled={!token}>Save</button>
            </form>
            <ul className="list">
              {leaderboard.map((row) => (
                <li key={row.user_id}>{row.name} — {row.total_predictions} picks</li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h3>Match Chat</h3>
            <div className="chat-box">
              {chat.map((m) => (
                <div key={m.id}><strong>{m.user_name}:</strong> {m.message}</div>
              ))}
            </div>
            <form className="row" onSubmit={handleChatSend}>
              <input placeholder={token ? 'Say something...' : 'Login to chat'} value={chatInput} onChange={(e) => setChatInput(e.target.value)} disabled={!token} />
              <button disabled={!token}>Send</button>
            </form>
          </section>
        </aside>
      </main>
    </div>
  );
}