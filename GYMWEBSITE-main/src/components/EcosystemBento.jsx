import { motion } from 'framer-motion';
import { ECOSYSTEM_NODES } from '../data/ecosystemData';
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
  return (
    <motion.section
      className="eco-section"
      id="apps"
      aria-labelledby="apps-title"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="eco-section-head">
        <div>
          <span className="eco-eyebrow">03 // COMPLETE 7-APP ARCHITECTURE</span>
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
          <motion.article
            key={node.id}
            className={`eco-bento-card accent-${node.accent} ${
              index === 0 || index === 4 || index === 6 || index === 7 ? 'span-2' : ''
            }`}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.24) }}
          >
            <div>
              <div className="eco-card-meta">
                <span className="eco-index tabular">{node.index}</span>
                <span className="eco-target">{node.target}</span>
                {getIcon(node.id)}
              </div>
              <h3>{node.name}</h3>
              <p>{node.summary}</p>
            </div>
            <div className="eco-card-foot">
              <code>{node.stack}</code>
            </div>
          </motion.article>
        ))}
      </div>
    </motion.section>
  );
}
