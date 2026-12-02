"use client";

import { BAO_VIBES, isVideoStyleCharacter, videoStyleCharacter, type BaoCharacter } from "@/lib/mandarin/bao-character";

export function LiveCharacterSettings({
  value,
  companionName,
  onChange,
}: {
  value: BaoCharacter;
  companionName: string;
  onChange: (next: BaoCharacter) => void;
}) {
  const videoStyleActive = isVideoStyleCharacter(value);
  const name = companionName.trim() || "Zhao Lusi";
  return (
    <div className="bao-character-settings">
      <label className="bao-game-banter-toggle">
        <input
          type="checkbox"
          checked={value.gameBanter}
          onChange={(e) => onChange({ ...value, gameBanter: e.target.checked })}
        />
        <span>
          <strong>Celetukan &amp; latihan nyambung</strong>
          <small>
            Habis mengulang, {name} ngajak ngobrol dari kata yang sama. Level ledekan tetap bisa diatur.
          </small>
        </span>
      </label>
      <div className="bao-vibe-grid" aria-label={`Gaya ngobrol ${name}`}>
        {BAO_VIBES.map((vibe) => (
          <button
            type="button"
            key={vibe.id}
            className={`bao-vibe ${value.vibe === vibe.id ? "selected" : ""}`}
            aria-pressed={value.vibe === vibe.id}
            onClick={() => onChange({ ...value, vibe: vibe.id })}
          >
            <span className="bao-vibe-emoji">{vibe.emoji}</span>
            <span>
              <strong>{vibe.label}</strong>
              <small>{vibe.description}</small>
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`bao-video-style ${videoStyleActive ? "active" : ""}`}
        aria-pressed={videoStyleActive}
        onClick={() => onChange(videoStyleCharacter(value))}
      >
        <span>🌶️</span>
        <span>
          <strong>Pakai gaya video</strong>
          <small>Gue–lo · roast pedas · heboh · latihan nyambung</small>
        </span>
        {videoStyleActive && <em className="bao-video-badge">✓ Aktif</em>}
      </button>
      <details className="bao-tuning" open={value.vibe === "custom" || undefined}>
        <summary>
          Racik kepribadian <span>Gaya, energi &amp; celetukan</span>
        </summary>
        <div className="bao-tuning-body">
          <label htmlFor="bao-address">Gaya sapaan</label>
          <select
            id="bao-address"
            value={value.address}
            onChange={(e) =>
              onChange({ ...value, address: e.target.value as BaoCharacter["address"] })
            }
          >
            <option value="aku-kamu">Aku – kamu</option>
            <option value="gue-lo">Gue – lo</option>
          </select>
          <label htmlFor="bao-energy">
            Energi <strong>{["", "Santai", "Ekspresif", "Heboh"][value.energy]}</strong>
          </label>
          <input
            id="bao-energy"
            type="range"
            min="1"
            max="3"
            step="1"
            value={value.energy}
            onChange={(e) => onChange({ ...value, energy: Number(e.target.value) })}
          />
          <label htmlFor="bao-teasing">
            Level ngeledek{" "}
            <strong>{["Mati", "Tipis", "Jahil", "Pedas"][value.teasing]}</strong>
          </label>
          <input
            id="bao-teasing"
            type="range"
            min="0"
            max="3"
            step="1"
            value={value.teasing}
            onChange={(e) => onChange({ ...value, teasing: Number(e.target.value) })}
          />
          <label htmlFor="bao-notes">
            Karakter versi lo <span>{value.notes.length}/600</span>
          </label>
          <textarea
            id="bao-notes"
            value={value.notes}
            maxLength={600}
            rows={3}
            placeholder="Contoh: Bestie sok galak, suka analogi absurd, ketawanya pendek. Kalau gue kesulitan, langsung lembut dan sabar."
            onChange={(e) => onChange({ ...value, notes: e.target.value })}
          />
          <label htmlFor="bao-favorite">
            Hal yang bikin {name} heboh <span>Opsional · {value.favoriteTopic.length}/160</span>
          </label>
          <input
            id="bao-favorite"
            value={value.favoriteTopic}
            maxLength={160}
            placeholder="Misalnya: drama Mandarin, bakpao, mobil sport"
            onChange={(e) => onChange({ ...value, favoriteTopic: e.target.value })}
          />
          <label htmlFor="bao-catchphrase">
            Celetukan khas <span>Opsional</span>
          </label>
          <input
            id="bao-catchphrase"
            value={value.catchphrase}
            maxLength={60}
            placeholder={`Contoh: ${name} melihat, ${name} menilai.`}
            onChange={(e) => onChange({ ...value, catchphrase: e.target.value })}
          />
          <small>Tersimpan otomatis. Berlaku saat panggilan berikutnya dimulai.</small>
        </div>
      </details>
    </div>
  );
}
