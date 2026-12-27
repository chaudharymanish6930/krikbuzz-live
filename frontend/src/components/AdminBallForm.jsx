import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function AdminBallForm({ matchId, lastSeq, token, onIngested }) {
  const [form, setForm] = useState({
    seq: (lastSeq || 0) + 1,
    over_num: 0,
    ball_num: 1,
    runs: 0,
    extras: 0,
    is_legal: true,
    is_wicket: false,
    batsman: 'Virat',
    bowler: 'Starc',
    commentary: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm((prev) => ({ ...prev, seq: (lastSeq || 0) + 1 }));
  }, [lastSeq]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/api/matches/${matchId}/balls`, {
        method: 'POST',
        token,
        body: {
          ...form,
          seq: Number(form.seq),
          over_num: Number(form.over_num),
          ball_num: Number(form.ball_num),
          runs: Number(form.runs),
          extras: Number(form.extras),
          commentary: form.commentary.trim() || null,
        },
      });
      setForm((prev) => ({ ...prev, commentary: '', is_wicket: false }));
      onIngested?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card admin-box" onSubmit={handleSubmit}>
      <h3>Admin Ball Ingest (Next Seq: #{(lastSeq || 0) + 1})</h3>
      <div className="grid-3">
        <label>Seq <input type="number" value={form.seq} onChange={(e) => setForm({ ...form, seq: e.target.value })} required /></label>
        <label>Over <input type="number" value={form.over_num} onChange={(e) => setForm({ ...form, over_num: e.target.value })} required /></label>
        <label>Ball <input type="number" value={form.ball_num} onChange={(e) => setForm({ ...form, ball_num: e.target.value })} required /></label>
        <label>Runs <input type="number" value={form.runs} onChange={(e) => setForm({ ...form, runs: e.target.value })} required /></label>
        <label>Extras <input type="number" value={form.extras} onChange={(e) => setForm({ ...form, extras: e.target.value })} /></label>
        <label>Batsman <input value={form.batsman} onChange={(e) => setForm({ ...form, batsman: e.target.value })} required /></label>
        <label>Bowler <input value={form.bowler} onChange={(e) => setForm({ ...form, bowler: e.target.value })} required /></label>
        <label className="check"><input type="checkbox" checked={form.is_legal} onChange={(e) => setForm({ ...form, is_legal: e.target.checked })} /> Legal</label>
        <label className="check"><input type="checkbox" checked={form.is_wicket} onChange={(e) => setForm({ ...form, is_wicket: e.target.checked })} /> Wicket</label>
      </div>
      <input
        placeholder="Commentary (optional)"
        value={form.commentary}
        onChange={(e) => setForm({ ...form, commentary: e.target.value })}
      />
      {error && <p className="err">{error}</p>}
      <button disabled={busy}>{busy ? 'Posting...' : 'Push Ball Live'}</button>
    </form>
  );
}