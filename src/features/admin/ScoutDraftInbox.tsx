import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

type Draft = {
  id: string;
  updatedAt: string;
  duplicate: string | null;
  published?: { slug: string };
  data: {
    name: string;
    description?: string;
    categorySlug: string;
    location: { address: string; lat: number; lng: number; source: string; precision: string };
    website?: string;
    phone?: string;
    phoneSource?: string;
    socials: { platform: string; url: string; source: string }[];
    sources: string[];
  };
};

export function ScoutDraftInbox({ onPublish }: { onPublish: () => Promise<void> }) {
  const [enabled, setEnabled] = useState(false);
  const [key, setKey] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/scout/status').then(async (response) => {
      if (response.ok && active) setEnabled((await response.json()).enabled === true);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function request(endpoint: string, body?: object) {
    const response = await fetch('/api/scout/drafts' + endpoint, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Không thể kết nối với hộp thư Scout.');
    return result;
  }

  async function load(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await request('');
      setDrafts(result.drafts);
    } catch (err) {
      setDrafts(null);
      setError(err instanceof Error ? err.message : 'Không thể tải bản nháp.');
    } finally {
      setBusy(false);
    }
  }

  async function publish(draft: Draft) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('/' + encodeURIComponent(draft.id) + '/publish', { updatedAt: draft.updatedAt });
      setMessage('Đã đăng ' + draft.data.name + ' lên Localfit.');
      const result = await request('');
      setDrafts(result.drafts);
      await onPublish();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng cửa hàng.');
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;
  return (
    <section id="scout-drafts" className="space-y-4 rounded-xl border border-[#CCD8CF] bg-[#F3F7F3] p-5" aria-labelledby="scout-drafts-title">
      <h2 id="scout-drafts-title" className="text-xl font-bold text-[#21382A]">Bản nháp từ Scout</h2>
      <form onSubmit={(event) => void load(event)} className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-medium text-[#21382A]">
          Khóa duyệt cục bộ
          <input type="password" autoComplete="off" required value={key}
            onChange={(event) => { setKey(event.target.value); setDrafts(null); }}
            className="rounded-md border border-[#ABBDB0] bg-white px-3 py-2" />
        </label>
        <button className="rounded-md bg-[#345341] px-4 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={busy}>
          Tải bản nháp
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="text-sm text-green-800">{message}</p>}
      {drafts?.length === 0 && <p className="text-sm">Chưa có bản nháp nào.</p>}
      {drafts?.map((draft) => {
        const { data } = draft;
        const map = new URL('https://www.google.com/maps/search/');
        map.searchParams.set('api', '1');
        map.searchParams.set('query', data.location.lat + ',' + data.location.lng);
        return (
          <article key={draft.id} className="space-y-2 rounded-lg border border-[#CCD8CF] bg-white p-4">
            <h3 className="font-semibold">{data.name}</h3>
            <p className="text-sm">{data.location.address}</p>
            <p className="text-sm">GPS {data.location.lat}, {data.location.lng} · {data.location.precision === 'approximate_area' ? 'Vị trí gần đúng' : 'Vị trí cửa hàng'} · {data.categorySlug}</p>
            {data.description && <p className="text-sm">{data.description}</p>}
            <div className="flex flex-wrap gap-3 text-sm text-[#234933]">
              <a className="underline" href={map.href} target="_blank" rel="noreferrer">Mở bản đồ</a>
              <a className="underline" href={data.location.source} target="_blank" rel="noreferrer">Nguồn vị trí</a>
              {data.phone && <a className="underline" href={'tel:' + data.phone}>{data.phone}</a>}
              {data.phoneSource && <a className="underline" href={data.phoneSource} target="_blank" rel="noreferrer">Nguồn số điện thoại</a>}
              {data.socials.map((item) => <a key={item.url} className="underline" href={item.url} target="_blank" rel="noreferrer">{item.platform}</a>)}
              {data.website && <a className="underline" href={data.website} target="_blank" rel="noreferrer">Website</a>}
            </div>
            <details className="text-sm">
              <summary>Nguồn thu thập</summary>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {Array.from(new Set([...data.sources, ...data.socials.map((item) => item.source)])).map((source) =>
                  <li key={source}><a className="break-all underline" href={source} target="_blank" rel="noreferrer">{source}</a></li>)}
              </ul>
            </details>
            {draft.published ? (
              <Link className="text-sm font-medium underline" to={'/shop/' + encodeURIComponent(draft.published.slug)}>Xem cửa hàng đã đăng</Link>
            ) : draft.duplicate ? (
              <p className="text-sm text-amber-800">Có thể trùng với <Link className="underline" to={'/shop/' + encodeURIComponent(draft.duplicate)}>cửa hàng đã có</Link>. Bản nháp đang chờ đối chiếu.</p>
            ) : (
              <button type="button" disabled={busy} onClick={() => void publish(draft)}
                className="rounded-md bg-[#345341] px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
                Duyệt và đăng
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
