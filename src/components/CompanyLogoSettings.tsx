import {localizeDiagnosticMessage} from '../utils/localizeDiagnosticMessage';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject, VNCompanyLogo, LogoTransition } from '../types/project';
import { NumberField } from './ui/NumberField';
import { FormField, Select, TextInput } from './ui/Form';
import SearchableSelect from './ui/SearchableSelect';
import HelpTip from './ui/HelpTip';
import CompanyLogoPlayer from './CompanyLogoPlayer';
import { companyLogoText } from './live-preview/runtime/companyLogoText';
import { companyLogoIssues, resolveCompanyLogoMedia } from '../utils/companyLogo';

const CompanyLogoSettings: React.FC<{
    project: VNProject; onChange: (logo: VNCompanyLogo) => void;
}> = ({ project, onChange }) => {
    const { t } = useTranslation('gameBuilder');
    const logo = project.buildOptions?.companyLogo ?? {};
    const set = (patch: Partial<VNCompanyLogo>) => onChange({ ...logo, ...patch });
    const [preview, setPreview] = useState<{ logo: VNCompanyLogo; nonce: number } | null>(null);
    const [previewEnded, setPreviewEnded] = useState(false);
    const media = resolveCompanyLogoMedia(project, logo);
    const issues = companyLogoIssues(project).map(issue => localizeDiagnosticMessage(issue, t));
    const options = (['images', 'backgrounds', 'videos'] as const).flatMap(pool => Object.values(project[pool] || {}).filter((a: any) => a.imageUrl || a.videoUrl).map((a: any) => ({ value: a.id, label: a.name, group: t(`companyLogo.${pool}`, pool) })));
    const number = (key: keyof VNCompanyLogo, label: string, fallback: number, min: number, max: number, unit?: 's' | 'pct' | 'deg', storedIn?: 'none') => <NumberField
        key={key} label={label} mode="optional" value={logo[key] as number | undefined} default={fallback} min={min} max={max} step={unit === 's' ? .1 : 1} unit={unit} storedIn={storedIn} onChange={n => set({ [key]: n })} />;
    const transition = (key: 'transitionIn' | 'transitionOut', label: string) => <FormField label={label}><Select value={logo[key] ?? 'fade'} onChange={e => set({ [key]: e.target.value as LogoTransition })}>
        {(['none', 'fade', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'zoom', 'wipe'] as const).map(v => <option key={v} value={v}>{t(`companyLogo.transition.${v}`, v.replace('-', ' '))}</option>)}
    </Select></FormField>;
    return <section style={{ margin: '14px 0', padding: 14, borderRadius: 10, background: 'rgba(15,23,42,.5)', border: '1px solid #64748b', textAlign: 'left', color: '#e2e8f0', fontSize: 14 }}>
        <div className="flex items-center gap-2"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={logo.enabled ?? false} onChange={e => set({ enabled: e.target.checked })} />{t('companyLogo.enabled', 'Show my company logo before the menu')}</label>
            <HelpTip topic={t('companyLogo.enabled', 'Show my company logo before the menu')}><p>{t('companyLogo.units', 'Position and size are percentages of the game screen, and times are in seconds (0 = instant). If skipping is off, players must wait for a logo video to finish. Some browsers ask the player before playing video sound.')}</p></HelpTip></div>
        <p className="my-2 text-sm">{t('companyLogo.order', 'Order: Flourish splash → your logo → your menu. Shown in test play and every build.')}</p>
        {logo.enabled && <div className="space-y-3">
            <FormField label={t('companyLogo.media', 'Logo image or video')}><SearchableSelect value={logo.assetId ?? ''} options={options} onChange={v => set({ assetId: v || null })} placeholder={t('companyLogo.choose', 'Choose media')} /></FormField>
            <p className="text-sm">{t('companyLogo.import', 'Add your logo in Assets (as an image, background or video), then pick it here.')}</p>
            <div className="grid grid-cols-2 gap-3">
                <FormField label={t('companyLogo.background', 'Background color')}><TextInput value={logo.backgroundColor ?? '#000000'} onChange={e => set({ backgroundColor: e.target.value })} /></FormField>
                <FormField label={t('companyLogo.fit', 'Media sizing')}><Select value={logo.fit ?? 'contain'} onChange={e => set({ fit: e.target.value as VNCompanyLogo['fit'] })}>
                    <option value="contain">{t('companyLogo.contain', 'Fit inside (no cropping)')}</option><option value="cover">{t('companyLogo.cover', 'Fill (may crop)')}</option><option value="fill">{t('companyLogo.stretch', 'Stretch')}</option>
                </Select></FormField>
                {number('x', t("localization.CompanyLogoSettings.left", "Left"), 0, 0, 100, 'pct')}{number('y', t("localization.CompanyLogoSettings.top", "Top"), 0, 0, 100, 'pct')}
                {number('width', t("localization.CompanyLogoSettings.width", "Width"), 100, 1, 100, 'pct')}{number('height', t("localization.CompanyLogoSettings.height", "Height"), 100, 1, 100, 'pct')}
                {number('opacity', t("localization.CompanyLogoSettings.opacity", "Opacity"), 1, 0, 100, 'pct', 'none')}{number('rotation', t("localization.CompanyLogoSettings.rotation", "Rotation"), 0, -360, 360, 'deg')}
                {transition('transitionIn', t('companyLogo.entry', 'Entrance transition'))}{transition('transitionOut', t('companyLogo.exit', 'Exit transition'))}
                {number('transitionInDuration', t("localization.CompanyLogoSettings.entrance_duration", "Entrance duration"), .5, 0, 60, 's')}{number('transitionOutDuration', t("localization.CompanyLogoSettings.exit_duration", "Exit duration"), .5, 0, 60, 's')}
                <FormField label={t('companyLogo.easing', 'Transition pacing')}><Select value={logo.easing ?? 'ease-in-out'} onChange={e => set({ easing: e.target.value as VNCompanyLogo['easing'] })}>
                    <option value="linear">{t("localization.CompanyLogoSettings.constant_speed", "Constant speed")}</option><option value="ease-in">{t("localization.CompanyLogoSettings.start_slowly", "Start slowly")}</option><option value="ease-out">{t("localization.CompanyLogoSettings.end_slowly", "End slowly")}</option><option value="ease-in-out">{t("localization.CompanyLogoSettings.start_and_end_slowly", "Start and end slowly")}</option>
                </Select></FormField>
                <FormField label={t('companyLogo.advance', 'Continue to menu')}><Select value={logo.advance ?? 'auto'} onChange={e => set({ advance: e.target.value as VNCompanyLogo['advance'] })}>
                    <option value="auto">{media.video ? t("localization.CompanyLogoSettings.when_the_video_ends", "When the video ends") : t("localization.CompanyLogoSettings.after_the_display_time", "After the display time")}</option><option value="click">{t("localization.CompanyLogoSettings.wait_for_the_player", "Wait for the player")}</option>
                </Select></FormField>
                {!media.video && logo.advance !== 'click' && number('duration', t("localization.CompanyLogoSettings.display_time_after_entrance", "Display time after entrance"), 3, 0, 3600, 's')}
                {media.video && <>{number('trimStart', t("localization.CompanyLogoSettings.video_start_blank_inherits_asset", "Video start (blank inherits asset)"), media.trim.start ?? 0, 0, 86400, 's')}
                    <NumberField label={t("localization.CompanyLogoSettings.video_end_blank_inherits_asset", "Video end (blank inherits asset)")} mode="optional" value={logo.trimEnd} default={media.trim.end} placeholderText={media.trim.end === undefined ? t("localization.CompanyLogoSettings.end_of_video", "End of video") : String(media.trim.end)} min={0} max={86400} step={.1} unit="s" onChange={n => set({ trimEnd: n })} />
                    {number('volume', t("localization.CompanyLogoSettings.video_volume", "Video volume"), 1, 0, 100, 'pct', 'none')}
                    <label className="flex items-center gap-2"><input type="checkbox" checked={logo.muted ?? true} onChange={e => set({ muted: e.target.checked })} />{t("localization.CompanyLogoSettings.mute_video", "Mute video")}</label></>}
                <label className="flex items-center gap-2"><input type="checkbox" checked={logo.skippable ?? true} onChange={e => set({ skippable: e.target.checked })} />{t("localization.CompanyLogoSettings.allow_skipping_the_logo", "Allow skipping the logo")}</label>
                <div className="flex items-center gap-2"><label className="flex items-center gap-2"><input type="checkbox" checked={logo.showContinueButton ?? true} onChange={e => set({ showContinueButton: e.target.checked })} />{t('companyLogo.showContinueButton', 'Show Continue button')}</label><HelpTip topic={t('companyLogo.showContinueButton', 'Show Continue button')}><p>{t('companyLogo.hiddenContinueHint', 'Without the button, players continue by clicking or tapping the logo, or with Tab and then Enter or Space. Automatic timing and skipping still work, and a Continue button always appears if the logo can’t load.')}</p></HelpTip></div>
                {logo.showContinueButton !== false && <FormField label={t('companyLogo.continueText', 'Continue button text')}><TextInput value={logo.continueText ?? ''} placeholder={companyLogoText(project.localization?.sourceLanguage).continue} onChange={e => set({ continueText: e.target.value || undefined })} /></FormField>}
            </div>
                                    {issues.map(issue => <p key={issue} role="alert">{issue}</p>)}
            <button type="button" disabled={issues.length > 0} className="px-4 py-2 rounded bg-violet-700 text-white disabled:opacity-50" onClick={() => { setPreview({ logo: { ...logo }, nonce: Date.now() }); setPreviewEnded(false); }}>{t('companyLogo.preview', 'Preview logo sequence')}</button>
            {preview && <div aria-label={t("localization.CompanyLogoSettings.logo_sequence_preview", "Logo sequence preview")} style={{ width: '100%', aspectRatio: `${project.gameResolution?.width || 1920} / ${project.gameResolution?.height || 1080}`, background: '#000' }}>
                {previewEnded ? <div className="h-full grid place-items-center text-white">{t('companyLogo.previewDone', 'The menu appears next.')}</div> : <CompanyLogoPlayer key={preview.nonce} project={project} logo={preview.logo} onComplete={() => setPreviewEnded(true)} />}
            </div>}
            {preview && <button type="button" className="px-3 py-2 underline" onClick={() => setPreview(null)}>{t('companyLogo.stopPreview', 'Close preview')}</button>}
        </div>}
    </section>;
}

export default CompanyLogoSettings;
