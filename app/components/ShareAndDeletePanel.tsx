import React, { useState } from 'react';
import type { Lang, PlanVersion, SharePacket } from '../../contract/types';
import type { Copy } from '../i18n';

interface ShareAndDeletePanelProps {
  t: Copy;
  lang: Lang;
  latestConfirmedVersion: PlanVersion | null;
  activeSharePacket: SharePacket | null;
  shareBusy: boolean;
  deleteBusy: boolean;
  deleteProgressMsg: string | null;
  deleteDoneMsg: string | null;
  onCreateShare: () => Promise<void>;
  onToggleShareActive: (active: boolean) => Promise<void>;
  onDeleteAllMyData: () => Promise<void>;
}

/**
 * Step 11 Owner Controls:
 * 1) One-button read-only Share Link (/share/<token>) + instant Turn off sharing.
 * 2) Batched Delete-My-Data removing files, photos, versions, findings, shares, and auth session.
 */
export function ShareAndDeletePanel({
  t,
  latestConfirmedVersion,
  activeSharePacket,
  shareBusy,
  deleteBusy,
  deleteProgressMsg,
  deleteDoneMsg,
  onCreateShare,
  onToggleShareActive,
  onDeleteAllMyData
}: ShareAndDeletePanelProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const shareUrl =
    activeSharePacket && typeof window !== 'undefined'
      ? `${window.location.origin}/share/${activeSharePacket.token}`
      : activeSharePacket
        ? `/share/${activeSharePacket.token}`
        : '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard blocked in headless browser contexts
    }
  };

  return (
    <section className="card confirm-card" data-testid="step11-share-delete-section">
      <h2 style={{ margin: 0 }}>{t.shareDeleteHeading}</h2>
      <p className="muted" style={{ margin: '6px 0 0' }}>
        {t.shareDeleteIntro}
      </p>

      <div className="site-study-grid">
        {/* Left: Read-Only Share Packet Link */}
        <div className="item-editor-card" style={{ marginTop: 0, background: '#fff' }}>
          <strong>{t.shareSectionTitle}</strong>
          <p className="muted" style={{ fontSize: '0.88rem', margin: '6px 0 10px' }}>
            {t.shareSectionNote}
          </p>

          {!latestConfirmedVersion ? (
            <div className="warning-box">{t.shareLockedNote}</div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-inline"
                  disabled={shareBusy}
                  onClick={onCreateShare}
                  data-testid="create-share-btn"
                >
                  {shareBusy ? '...' : t.createShareBtn}
                </button>

                {activeSharePacket && activeSharePacket.active && (
                  <button
                    type="button"
                    className="btn btn-inline btn-secondary"
                    disabled={shareBusy}
                    onClick={() => onToggleShareActive(false)}
                    data-testid="revoke-share-btn"
                  >
                    {t.turnOffShareBtn}
                  </button>
                )}

                {activeSharePacket && !activeSharePacket.active && (
                  <button
                    type="button"
                    className="btn btn-inline"
                    disabled={shareBusy}
                    onClick={() => onToggleShareActive(true)}
                    data-testid="reopen-share-btn"
                  >
                    {t.turnOnShareBtn}
                  </button>
                )}
              </div>

              {activeSharePacket && (
                <div
                  className={activeSharePacket.active ? 'info-box' : 'warning-box'}
                  data-testid="share-link-box"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      className={`badge ${activeSharePacket.active ? 'badge-ok' : 'badge-warn'}`}
                      data-testid={activeSharePacket.active ? 'share-active-badge' : 'share-inactive-badge'}
                    >
                      {activeSharePacket.active ? t.shareActiveBadge : t.shareOffBadge}
                    </span>
                    {activeSharePacket.active && (
                      <button
                        type="button"
                        className="btn-link"
                        onClick={handleCopyShareUrl}
                        data-testid="copy-share-btn"
                      >
                        {copiedUrl ? t.shareCopiedMsg : t.copyShareBtn}
                      </button>
                    )}
                  </div>
                  <div style={{ marginTop: 8, wordBreak: 'break-all', fontSize: '0.88rem' }}>
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="share-link-anchor"
                    >
                      {shareUrl}
                    </a>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Delete My Data (Batched + Verified) */}
        <div className="item-editor-card" style={{ marginTop: 0, borderColor: '#fca5a5', background: '#fef2f2' }}>
          <strong style={{ color: '#991b1b' }}>{t.deleteSectionTitle}</strong>
          <p className="muted" style={{ fontSize: '0.88rem', margin: '6px 0 12px', color: '#7f1d1d' }}>
            {t.deleteSectionNote}
          </p>

          {!confirmingDelete ? (
            <button
              type="button"
              className="btn btn-inline"
              style={{ background: '#dc2626' }}
              disabled={deleteBusy}
              onClick={() => setConfirmingDelete(true)}
              data-testid="delete-my-data-btn"
            >
              {t.deleteMyDataBtn}
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-inline"
                style={{ background: '#b91c1c' }}
                disabled={deleteBusy}
                onClick={async () => {
                  await onDeleteAllMyData();
                  setConfirmingDelete(false);
                }}
                data-testid="confirm-delete-all-btn"
              >
                {deleteBusy ? t.deletingDataBtn : t.confirmDeleteAllBtn}
              </button>
              <button
                type="button"
                className="btn btn-inline btn-secondary"
                disabled={deleteBusy}
                onClick={() => setConfirmingDelete(false)}
                data-testid="cancel-delete-btn"
              >
                {t.cancelDeleteBtn}
              </button>
            </div>
          )}

          {deleteProgressMsg && (
            <div className="info-box" data-testid="delete-progress-box">
              {deleteProgressMsg}
            </div>
          )}

          {deleteDoneMsg && (
            <div className="success-box" data-testid="delete-verified-banner">
              {deleteDoneMsg}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
