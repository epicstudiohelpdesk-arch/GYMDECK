import { ECOSYSTEM_NODES } from '../data/ecosystemData';
import { useScrollReveal } from '../hooks/useKineticScroll';
import {
  CameraEyeIcon,
  DesktopIcon,
  LayersHubIcon,
  MessagePulseIcon,
  ShieldSignalIcon,
  SmartphoneIcon,
} from './BrandIcons';

function getIcon(id) {
  switch (id) {
    case 'owner-desktop':
      return <DesktopIcon className="icon-18" />;
    case 'central-web':
      return <LayersHubIcon className="icon-18" />;
    case 'messaging-lines':
      return <MessagePulseIcon className="icon-18" />;
    case 'cctv-edge':
      return <CameraEyeIcon className="icon-18" />;
    case 'commerce-logistics':
      return <ShieldSignalIcon className="icon-18" />;
    default:
      return <SmartphoneIcon className="icon-18" />;
  }
}

export function EcosystemBento() {
  const [ref, visible] = useScrollReveal({ threshold: 0.08 });

  return (
    <section
      ref={ref}
      className={`eco-section kinetic-reveal ${visible ? 'is-visible' : ''}`}
      id="apps"
      aria-labelledby="apps-title"
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">02 // COMPLETE 7-APP ARCHITECTURE</span>
          <h2 id="apps-title" className="eco-heading">
            Every surface connected.
          </h2>
        </div>
        <p className="eco-subcopy">
          One central PostgreSQL 16 + Cloudflare R2 backbone powers offline mobile apps, Windows
          POS desktops, web admin, and 24/7 messaging daemons.
        </p>
      </div>

      <div className="eco-bento-grid">
        {ECOSYSTEM_NODES.map((node, index) => (
          <article
            key={node.id}
            className={`eco-bento-card accent-${node.accent} ${
              index === 0 || index === 4 || index === 6 || index === 7 ? 'span-2' : ''
            } kinetic-stagger`}
            style={{ '--stagger': String(index + 1) }}
          >
            <div className="eco-card-top">
              <div className="eco-card-meta">
                <span className="eco-index">{node.index}</span>
                <span className="eco-target">{node.target}</span>
                {getIcon(node.id)}
              </div>
              <h3>{node.name}</h3>
              <p>{node.summary}</p>
            </div>
            <div className="eco-card-foot">
              <code>{node.stack}</code>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
