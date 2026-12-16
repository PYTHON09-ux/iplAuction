import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, formatCurrency } from '../utils/api';
import Icon from '../components/Icon';
import '../styles/history.css';

const initials = (n = '') => n.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

const Avatar = ({ p, size = 40 }) => p?.imageUrl
  ? <img className="h-av" src={p.imageUrl} alt={p.name} style={{ width: size, height: size }} />
  : <div className="h-av" style={{ width: size, height: size }}>{initials(p?.name)}</div>;

const TeamTag = ({ team }) => team ? (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    {team.logo
      ? <img src={team.logo} alt="" style={{ width: 18, height: 18, borderRadius: 4, objectFit: 'cover' }} />
      : <span style={{ width: 8, height: 8, borderRadius: '50%', background: team.color }} />}
    {team.shortName}
  </span>
) : null;

const fmtTime = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—');

export default function History() {
  const { activeEvent, showToast } = useApp();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = activeEvent ? { auctionEvent: activeEvent._id } : {};
    setLoading(true);
    api.getAuctionHistory(params)
      .then(setHistory)
      .catch(e => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [activeEvent]);

  const sold = history.filter(h => h.status === 'Sold');
  const unsold = history.filter(h => h.status === 'Unsold');
  const totalSpent = sold.reduce((s, h) => s + h.currentBid, 0);
  const avgSale = sold.length ? Math.round(totalSpent / sold.length) : 0;

  const stats = [
    { label: 'Total auctions', value: history.length, color: 'var(--text)' },
    { label: 'Sold', value: sold.length, color: 'var(--green)' },
    { label: 'Unsold', value: unsold.length, color: '#fb7185' },
    { label: 'Total spent', value: formatCurrency(totalSpent), color: 'var(--gold)', small: true },
    { label: 'Average sale', value: formatCurrency(avgSale), color: 'var(--blue)', small: true },
  ];

  return (
    <div className="h-wrap">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1><Icon name="history" size={28} /> Auction history</h1>
          <p>{activeEvent ? activeEvent.name : 'All auctions'} · {history.length} results</p>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: 0 }}>
        {stats.map(s => (
          <div key={s.label} className="stat-card">
            <div className="label">{s.label}</div>
            <div className="value" style={{ color: s.color, fontSize: s.small ? '1.35rem' : undefined }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header"><h2>All results</h2></div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Loading…</div>
        ) : history.length === 0 ? (
          <div className="empty-state"><div className="icon"><Icon name="history" size={30} /></div><p>No auction history yet</p></div>
        ) : (
          <>
            {/* laptop / tablet */}
            <div className="table-wrap h-table">
              <table>
                <thead>
                  <tr><th>#</th><th>Player</th><th>Role</th><th>Result</th><th>Team</th><th>Base price</th><th>Final price</th><th>Bids</th><th>Time</th></tr>
                </thead>
                <tbody>
                  {history.map((h, i) => (
                    <tr key={h._id}>
                      <td style={{ color: 'var(--text3)', fontSize: '.78rem' }}>{i + 1}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar p={h.player} size={32} />
                          <span style={{ fontWeight: 600 }}>{h.player?.name}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text2)', fontSize: '.82rem' }}>{h.player?.role}</td>
                      <td><span className={`badge badge-${h.status.toLowerCase()}`}>{h.status}</span></td>
                      <td>{h.status === 'Sold' && h.currentBidTeam ? <TeamTag team={h.currentBidTeam} /> : '—'}</td>
                      <td style={{ color: 'var(--text2)' }}>{formatCurrency(h.basePrice)}</td>
                      <td><b style={{ color: h.status === 'Sold' ? 'var(--green)' : 'var(--text3)' }}>{h.status === 'Sold' ? formatCurrency(h.currentBid) : '—'}</b></td>
                      <td style={{ color: 'var(--text3)' }}>{h.bids.length}</td>
                      <td style={{ color: 'var(--text3)', fontSize: '.8rem' }}>{fmtTime(h.endTime)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* phone */}
            <div className="h-cards">
              {history.map((h, i) => (
                <div key={h._id} className="h-item">
                  <div className="h-item-top">
                    <Avatar p={h.player} />
                    <div style={{ minWidth: 0 }}>
                      <div className="h-name">{h.player?.name}</div>
                      <div className="h-sub">#{i + 1} · {h.player?.role}</div>
                    </div>
                    <div className="h-price">
                      {h.status === 'Sold'
                        ? <b>{formatCurrency(h.currentBid)}</b>
                        : <span className="badge badge-unsold">Unsold</span>}
                    </div>
                  </div>
                  <div className="h-meta">
                    {h.status === 'Sold' && h.currentBidTeam && <span><Icon name="shield" size={13} /><TeamTag team={h.currentBidTeam} /></span>}
                    <span><Icon name="wallet" size={13} />Base {formatCurrency(h.basePrice)}</span>
                    <span><Icon name="gavel" size={13} />{h.bids.length} bids</span>
                    <span><Icon name="chart" size={13} />{fmtTime(h.endTime)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {sold.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h2>Bid breakdown</h2>
            <span style={{ fontSize: '.8rem', color: 'var(--text3)' }}>Latest {Math.min(12, sold.length)} sales</span>
          </div>
          <div className="h-break">
            {sold.slice(0, 12).map(h => (
              <div key={h._id} className="h-break-card">
                <div className="h-item-top" style={{ marginBottom: 10 }}>
                  <Avatar p={h.player} size={36} />
                  <div style={{ minWidth: 0 }}>
                    <div className="h-name">{h.player?.name}</div>
                    <div className="h-sub">{h.player?.role} · {h.bids.length} bids</div>
                  </div>
                  <div className="h-price"><b style={{ fontSize: '1.05rem' }}>{formatCurrency(h.currentBid)}</b></div>
                </div>
                <div className="h-bids">
                  {[...h.bids].reverse().map((b, i) => (
                    <div key={i} className={`h-bid${i === 0 ? ' top' : ''}`}>
                      <span>{i === 0 && <Icon name="award" size={13} />}{b.teamName}</span>
                      <span>{formatCurrency(b.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}