import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copyright,
  Info,
  Keyboard,
  LocateFixed,
  Monitor,
  Palette,
  Play,
  RotateCcw,
  Settings,
  Sliders,
  Volume2,
  X,
} from 'lucide-react';
import { GameSettings, GraphicsQuality, ROOM_LIST, RoomId, TimePresetId } from '../types/game';
import { useLanguage } from '../i18n/LanguageContext';

type MenuSectionId = 'main' | 'settings' | 'about';
type SettingCategoryId = 'general' | 'graphics' | 'sound' | 'others';

interface GamePauseMenuProps {
  open: boolean;
  activeRoom: RoomId;
  timeHours: number;
  autoCycleTime: boolean;
  soundEnabled: boolean;
  showKeyGuide: boolean;
  settings: GameSettings;
  onClose: () => void;
  onChangeRoom: (room: RoomId) => void;
  onOpenStudio: () => void;
  onToggleAutoCycleTime: () => void;
  onApplyTimePreset: (preset: TimePresetId) => void;
  onToggleSound: () => void;
  onToggleKeyGuide: () => void;
  onResetRoomLayout: () => void;
  onResetCamera: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSettings: () => void;
}

export function GamePauseMenu({
  open,
  activeRoom,
  timeHours,
  autoCycleTime,
  soundEnabled,
  showKeyGuide,
  settings,
  onClose,
  onChangeRoom,
  onOpenStudio,
  onToggleAutoCycleTime,
  onApplyTimePreset,
  onToggleSound,
  onToggleKeyGuide,
  onResetRoomLayout,
  onResetCamera,
  onUpdateSettings,
  onResetSettings,
}: GamePauseMenuProps) {
  const { lang, setLang, t } = useLanguage();
  const listRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<MenuSectionId>('main');
  const [settingCat, setSettingCat] = useState<SettingCategoryId>('general');

  if (!open) return null;

  const scrollMenuBy = (deltaY: number) => {
    listRef.current?.scrollBy({ top: deltaY, behavior: 'smooth' });
  };

  const settingCategories: Array<{ id: SettingCategoryId; label: string; icon: React.ReactNode }> = [
    { id: 'general', label: t('General', 'Umum'), icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'graphics', label: t('Graphics', 'Grafik'), icon: <Monitor className="w-3.5 h-3.5" /> },
    { id: 'sound', label: t('Sound', 'Suara'), icon: <Volume2 className="w-3.5 h-3.5" /> },
    { id: 'others', label: t('Others', 'Lain-lain'), icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0f17]/78 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t('Pause Menu', 'Menu Jeda')}
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-[#1a1d28] border border-white/15 text-white shadow-2xl overflow-hidden">
        {/* Top Header of Menu + Arena Dropdown at the top */}
        <div className="px-4 py-3.5 bg-[#222636] border-b border-white/12 shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#f4be6c] text-[#1c1d26] text-[10px] font-bold uppercase tracking-wider">
                {t('Paused', 'Jeda')}
              </span>
              <h2 className="text-[15px] font-bold tracking-tight">
                {t('Game Menu', 'Menu Permainan')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#b9c0d6] hover:text-white hover:bg-white/12 transition-colors"
              title={t('Resume (Esc)', 'Lanjutkan (Esc)')}
              aria-label={t('Close menu', 'Tutup menu')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Arena Dropdown moved cleanly to the top inside Menu */}
          <div className="flex items-center gap-2.5 bg-[#161923] border border-white/12 rounded-xl px-3 py-2">
            <label
              htmlFor="pause-menu-arena-select"
              className="text-[12px] font-semibold text-[#f4be6c] whitespace-nowrap shrink-0"
            >
              {t('Arena', 'Arena')}
            </label>
            <select
              id="pause-menu-arena-select"
              value={activeRoom}
              onChange={(e) => {
                onChangeRoom(e.target.value as RoomId);
                onClose();
              }}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#25293a] border border-white/15 text-white text-[12px] font-semibold focus:outline-none focus:border-[#f4be6c] cursor-pointer"
            >
              {ROOM_LIST.map((r) => (
                <option key={r.id} value={r.id}>
                  {lang === 'id' ? r.labelId : r.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scroll Up Button */}
        <button
          type="button"
          onClick={() => scrollMenuBy(-160)}
          className="w-full py-1.5 bg-[#171a24] hover:bg-[#222636] border-b border-white/10 text-[#aeb6cb] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1 shrink-0 transition-colors"
          aria-label={t('Scroll menu up', 'Gulir menu ke atas')}
        >
          <ChevronUp className="w-3.5 h-3.5" />
          <span>{t('Scroll Up', 'Gulir Atas')}</span>
        </button>

        {/* Scrollable Menu List Body */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-2.5"
        >
          {/* Quick Main Action Buttons */}
          <button
            type="button"
            onClick={onClose}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4be6c] hover:bg-[#f7cd8b] text-[#1c1d26] font-bold text-[13px] flex items-center justify-between transition-colors shadow-sm"
          >
            <span className="flex items-center gap-2">
              <Play className="w-4 h-4 fill-current" />
              {t('Resume Game', 'Lanjutkan Bermain')}
            </span>
            <span className="text-[11px] font-semibold opacity-75">Esc</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#25293a] hover:bg-[#2e3348] border border-white/12 text-white font-semibold text-[13px] flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#8ea8ff]" />
              {t('Character Studio', 'Character Studio')}
            </span>
            <span className="text-[11px] text-[#aeb6cb]">
              {t('Customize Doll', 'Ubah Karakter')}
            </span>
          </button>

          {/* Expandable Setting Section */}
          <div className="rounded-xl bg-[#212534] border border-white/12 overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveSection((s) => (s === 'settings' ? 'main' : 'settings'))}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-2 font-semibold text-[13px]">
                <Settings className="w-4 h-4 text-[#6ec89c]" />
                {t('Settings', 'Setting / Pengaturan')}
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-[#aeb6cb]">
                {t('General, Graphics, Sound, Others', 'Umum, Grafik, Suara, Lainnya')}
                {activeSection === 'settings' ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {activeSection === 'settings' && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-3 bg-[#181b27]">
                {/* Setting Sub-tabs */}
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#12141e] border border-white/10">
                  {settingCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSettingCat(cat.id)}
                      className={`py-1.5 px-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                        settingCat === cat.id
                          ? 'bg-[#2f2a48] text-white shadow-xs'
                          : 'text-[#aeb6cb] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat.icon}
                      <span className="truncate">{cat.label}</span>
                    </button>
                  ))}
                </div>

                {/* 1. UMUM / GENERAL */}
                {settingCat === 'general' && (
                  <div className="space-y-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Language', 'Bahasa')}</span>
                      <div className="flex p-0.5 rounded-lg bg-[#12141e] border border-white/10">
                        <button
                          type="button"
                          onClick={() => setLang('id')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                            lang === 'id' ? 'bg-[#f4be6c] text-[#1c1d26]' : 'text-[#aeb6cb]'
                          }`}
                        >
                          Indonesia
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang('en')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                            lang === 'en' ? 'bg-[#f4be6c] text-[#1c1d26]' : 'text-[#aeb6cb]'
                          }`}
                        >
                          English
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Day/Night Time Cycle', 'Siklus Waktu Otomatis')}</span>
                      <button
                        type="button"
                        onClick={onToggleAutoCycleTime}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                          autoCycleTime ? 'bg-[#6ec89c] text-[#141724]' : 'bg-white/12 text-[#d2d7e8]'
                        }`}
                      >
                        {autoCycleTime ? t('On', 'Aktif') : t('Off', 'Mati')}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Time of Day', 'Atur Waktu Cepat')}</span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            ['morning', t('Morning', 'Pagi'), timeHours >= 5 && timeHours < 10],
                            ['day', t('Day', 'Siang'), timeHours >= 10 && timeHours < 15.5],
                            ['sunset', t('Sunset', 'Sore'), timeHours >= 15.5 && timeHours < 19],
                            ['night', t('Night', 'Malam'), timeHours >= 19 || timeHours < 5],
                          ] as Array<[TimePresetId, string, boolean]>
                        ).map(([id, label, active]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onApplyTimePreset(id)}
                            className={`px-2 py-1 rounded-md text-[11px] font-medium ${
                              active ? 'bg-[#f4be6c] text-[#1c1d26]' : 'bg-white/10 text-[#d2d7e8] hover:bg-white/18'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Show Status HUD', 'Tampilkan Status HUD')}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ showStatusHud: !settings.showStatusHud })}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                          settings.showStatusHud ? 'bg-[#6ec89c] text-[#141724]' : 'bg-white/12 text-[#d2d7e8]'
                        }`}
                      >
                        {settings.showStatusHud ? t('Shown', 'Tampil') : t('Hidden', 'Sembunyi')}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onToggleKeyGuide}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium flex items-center justify-center gap-1.5"
                      >
                        <Keyboard className="w-3.5 h-3.5 text-[#f4be6c]" />
                        {showKeyGuide ? t('Hide Keys', 'Tutup Panduan') : t('Keyboard Guide', 'Panduan Tombol')}
                      </button>
                      <button
                        type="button"
                        onClick={onResetRoomLayout}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#ff9f7d]" />
                        {t('Reset Room', 'Reset Ruang')}
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. GRAFIK / GRAPHICS */}
                {settingCat === 'graphics' && (
                  <div className="space-y-3 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Render Quality', 'Kualitas Grafik')}</span>
                      <div className="flex p-0.5 rounded-lg bg-[#12141e] border border-white/10">
                        {(
                          [
                            ['low', t('Low', 'Rendah')],
                            ['medium', t('Medium', 'Sedang')],
                            ['high', t('High', 'Tinggi')],
                          ] as Array<[GraphicsQuality, string]>
                        ).map(([q, lbl]) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => onUpdateSettings({ graphicsQuality: q })}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                              settings.graphicsQuality === q
                                ? 'bg-[#f4be6c] text-[#1c1d26]'
                                : 'text-[#aeb6cb] hover:text-white'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Dynamic Shadows', 'Bayangan Dinamis')}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ shadowsEnabled: !settings.shadowsEnabled })}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                          settings.shadowsEnabled ? 'bg-[#6ec89c] text-[#141724]' : 'bg-white/12 text-[#d2d7e8]'
                        }`}
                      >
                        {settings.shadowsEnabled ? t('On', 'Aktif') : t('Off', 'Mati')}
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[#d2d7e8] mb-1">
                        <span>{t('Scene Brightness', 'Kecerahan Layar')}</span>
                        <span className="font-mono-tabular text-[#f4be6c]">
                          {Math.round(settings.brightness * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.3}
                        step={0.02}
                        value={settings.brightness}
                        onChange={(e) => onUpdateSettings({ brightness: Number(e.target.value) })}
                        className="w-full accent-[#f4be6c]"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[#d2d7e8] mb-1">
                        <span>{t('Camera FOV', 'Sudut Kamera (FOV)')}</span>
                        <span className="font-mono-tabular text-[#f4be6c]">{settings.cameraFov}°</span>
                      </div>
                      <input
                        type="range"
                        min={28}
                        max={48}
                        step={1}
                        value={settings.cameraFov}
                        onChange={(e) => onUpdateSettings({ cameraFov: Number(e.target.value) })}
                        className="w-full accent-[#f4be6c]"
                      />
                    </div>
                  </div>
                )}

                {/* 3. SUARA / SOUND */}
                {settingCat === 'sound' && (
                  <div className="space-y-3 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">{t('Sound Effects', 'Efek Suara')}</span>
                      <button
                        type="button"
                        onClick={onToggleSound}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                          soundEnabled ? 'bg-[#6ec89c] text-[#141724]' : 'bg-white/12 text-[#d2d7e8]'
                        }`}
                      >
                        {soundEnabled ? t('On', 'Aktif') : t('Muted', 'Bisu')}
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[#d2d7e8] mb-1">
                        <span>{t('Master Volume', 'Volume Suara')}</span>
                        <span className="font-mono-tabular text-[#f4be6c]">
                          {Math.round(settings.soundVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.soundVolume}
                        onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                        className="w-full accent-[#f4be6c]"
                      />
                    </div>
                  </div>
                )}

                {/* 4. LAIN-LAIN / OTHERS */}
                {settingCat === 'others' && (
                  <div className="space-y-3 text-[12px]">
                    <div>
                      <div className="flex justify-between text-[#d2d7e8] mb-1">
                        <span>{t('Walk Speed', 'Kecepatan Gerak')}</span>
                        <span className="font-mono-tabular text-[#f4be6c]">
                          {settings.walkSpeedMult.toFixed(2)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.45}
                        step={0.05}
                        value={settings.walkSpeedMult}
                        onChange={(e) => onUpdateSettings({ walkSpeedMult: Number(e.target.value) })}
                        className="w-full accent-[#f4be6c]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#d2d7e8]">
                        {t('Room-Edge Arena Door', 'Portal Pindah Arena di Ujung Kamar')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ edgePortalEnabled: !settings.edgePortalEnabled })}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                          settings.edgePortalEnabled ? 'bg-[#6ec89c] text-[#141724]' : 'bg-white/12 text-[#d2d7e8]'
                        }`}
                      >
                        {settings.edgePortalEnabled ? t('On', 'Aktif') : t('Off', 'Mati')}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onResetCamera}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium flex items-center justify-center gap-1.5"
                      >
                        <LocateFixed className="w-3.5 h-3.5 text-[#f4be6c]" />
                        {t('Reset Camera', 'Reset Kamera')}
                      </button>
                      <button
                        type="button"
                        onClick={onResetSettings}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#ff9f7d]" />
                        {t('Default Settings', 'Pengaturan Awal')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Expandable About Section (Copyright KangLogic) */}
          <div className="rounded-xl bg-[#212534] border border-white/12 overflow-hidden">
            <button
              type="button"
              onClick={() => setActiveSection((s) => (s === 'about' ? 'main' : 'about'))}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-2 font-semibold text-[13px]">
                <Info className="w-4 h-4 text-[#f4be6c]" />
                {t('About', 'About / Tentang')}
              </span>
              {activeSection === 'about' ? (
                <ChevronUp className="w-4 h-4 text-[#aeb6cb]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#aeb6cb]" />
              )}
            </button>

            {activeSection === 'about' && (
              <div className="px-3.5 pb-3.5 pt-2.5 border-t border-white/10 bg-[#181b27] space-y-2 text-[12px]">
                <div className="font-bold text-[14px] text-white">Atelier Doll 3D</div>
                <p className="text-[#c4cbe0] leading-relaxed">
                  {t(
                    'Interactive 3D character studio and daily-life room simulation with customizable rooms, furniture arrangement, and poses.',
                    'Studio karakter 3D interaktif dan game simulasi kegiatan sehari-hari dengan kamar yang bisa ditata bebas.',
                  )}
                </p>
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#222638] border border-[#f4be6c]/35 text-[#f4be6c]">
                  <Copyright className="w-4 h-4 shrink-0" />
                  <div className="text-[11px] leading-snug">
                    <div className="font-bold">© 2026 KangLogic</div>
                    <div className="text-[#dce2f5]">
                      {t('All Rights Reserved · Developed by KangLogic', 'Hak Cipta Dilindungi Undang-Undang · KangLogic')}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scroll Down Button */}
        <button
          type="button"
          onClick={() => scrollMenuBy(160)}
          className="w-full py-1.5 bg-[#171a24] hover:bg-[#222636] border-t border-white/10 text-[#aeb6cb] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1 shrink-0 transition-colors"
          aria-label={t('Scroll menu down', 'Gulir menu ke bawah')}
        >
          <ChevronDown className="w-3.5 h-3.5" />
          <span>{t('Scroll Down', 'Gulir Bawah')}</span>
        </button>
      </div>
    </div>
  );
}
