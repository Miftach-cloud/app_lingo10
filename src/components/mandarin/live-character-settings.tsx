"use client";

import { BAO_VIBES, type BaoCharacter } from "@/lib/mandarin/bao-character";

export function LiveCharacterSettings({ value, onChange }: { value: BaoCharacter; onChange: (next: BaoCharacter) => void }) {
  return <div className="bao-character-settings">
    <div className="bao-avatar-switch" role="group" aria-label="Tampilan teman ngobrol">
      <button type="button" aria-pressed={value.liveAvatar === "woman"} onClick={() => onChange({ ...value, liveAvatar: "woman" })}><span>✦</span><strong>Karakter perempuan</strong><small>Wajah ekspresif</small></button>
      <button type="button" aria-pressed={value.liveAvatar === "pet"} onClick={() => onChange({ ...value, liveAvatar: "pet" })}><span>🐾</span><strong>Pet pilihanmu</strong><small>Panda, kucing, atau naga</small></button>
    </div>
    <label className="bao-game-banter-toggle"><input type="checkbox" checked={value.gameBanter} onChange={e => onChange({ ...value, gameBanter: e.target.checked })} /><span><strong>Celetukan saat tebak-tebakan</strong><small>Spontan, jahil, kadang sewot gemas. Level ledekan tetap bisa diatur.</small></span></label>
    <div className="bao-vibe-grid" aria-label="Gaya ngobrol Bao">
      {BAO_VIBES.map(vibe => <button type="button" key={vibe.id} className={`bao-vibe ${value.vibe === vibe.id ? "selected" : ""}`} aria-pressed={value.vibe === vibe.id} onClick={() => onChange({ ...value, vibe: vibe.id })}>
        <span className="bao-vibe-emoji">{vibe.emoji}</span><span><strong>{vibe.label}</strong><small>{vibe.description}</small></span>
      </button>)}
    </div>
    <details className="bao-tuning" open={value.vibe === "custom" || undefined}>
      <summary>Racik kepribadian <span>Gaya, energi & celetukan</span></summary>
      <div className="bao-tuning-body">
        <label htmlFor="bao-address">Gaya sapaan</label>
        <select id="bao-address" value={value.address} onChange={e => onChange({ ...value, address: e.target.value as BaoCharacter["address"] })}><option value="aku-kamu">Aku – kamu</option><option value="gue-lo">Gue – lo</option></select>
        <label htmlFor="bao-energy">Energi <strong>{["", "Santai", "Ekspresif", "Heboh"][value.energy]}</strong></label>
        <input id="bao-energy" type="range" min="1" max="3" step="1" value={value.energy} onChange={e => onChange({ ...value, energy: Number(e.target.value) })} />
        <label htmlFor="bao-teasing">Level ngeledek <strong>{["Mati", "Tipis", "Jahil", "Pedas"][value.teasing]}</strong></label>
        <input id="bao-teasing" type="range" min="0" max="3" step="1" value={value.teasing} onChange={e => onChange({ ...value, teasing: Number(e.target.value) })} />
        <label htmlFor="bao-notes">Karakter versi lo <span>{value.notes.length}/600</span></label>
        <textarea id="bao-notes" value={value.notes} maxLength={600} rows={3} placeholder="Contoh: Bestie sok galak, suka analogi absurd, ketawanya pendek. Kalau gue kesulitan, langsung lembut dan sabar." onChange={e => onChange({ ...value, notes: e.target.value })} />
        <label htmlFor="bao-catchphrase">Celetukan khas <span>Opsional</span></label>
        <input id="bao-catchphrase" value={value.catchphrase} maxLength={60} placeholder="Contoh: Bao melihat, Bao menilai." onChange={e => onChange({ ...value, catchphrase: e.target.value })} />
        <small>Tersimpan otomatis. Berlaku saat panggilan berikutnya dimulai.</small>
      </div>
    </details>
  </div>;
}
