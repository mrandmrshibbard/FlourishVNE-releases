import React from 'react';
import HelpTip from './ui/HelpTip';
import {useTranslation} from 'react-i18next';

export default function PhoneAvailabilityControl({disabled,onChange}:{disabled?:boolean;onChange:(disabled:boolean)=>void}) {
    const {t}=useTranslation('ui');
    return <div className="rounded border border-[var(--border-subtle)] p-3 mb-4 space-y-2">
        <label className="flex gap-2 items-center text-sm font-semibold">
            <input type="checkbox" checked={!disabled} onChange={event=>onChange(!event.target.checked)}/>
            {t('systems.phoneInclude','Include phone in game')}
        </label>
        <div className="text-sm text-[var(--text-secondary)] flex items-start gap-1.5"><span>{t('systems.phoneOffShort', 'Uncheck to turn off the whole phone in Test Play and built games. Your setup is kept.')}</span><HelpTip topic={t('systems.phoneInclude', 'Include phone in game')}><p>{t('systems.phoneOffHelp', 'While it’s off, phone commands are skipped, phone buttons and the hotkey do nothing, and reply or call actions don’t run — check that your story doesn’t depend on them. Check the box again to bring the phone back, then save and rebuild.')}</p></HelpTip></div>
    </div>;
}
