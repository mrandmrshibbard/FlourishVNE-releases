import React from 'react';
import { InGameUIElement } from '../layout';
import { PropsEditorProps } from './fields';

import HistorySection from './HistorySection';
import PlaybackSection from './PlaybackSection';
import DialogueBoxSection from './DialogueBoxSection';
import NameBoxSection from './NameBoxSection';
import ChoiceButtonsSection from './ChoiceButtonsSection';
import InputBoxSection from './InputBoxSection';
import QuickMenuSection from './QuickMenuSection';
import PhoneSection from './PhoneSection';
import ConfirmDialogsSection from './ConfirmDialogsSection';

const SECTIONS: Partial<Record<InGameUIElement, React.FC<PropsEditorProps>>> = {
    history: HistorySection,
    playback: PlaybackSection,
    dialogueBox: DialogueBoxSection,
    nameBox: NameBoxSection,
    choiceButtons: ChoiceButtonsSection,
    inputBox: InputBoxSection,
    quickMenu: QuickMenuSection,
    phone: PhoneSection,
    confirmDialogs: ConfirmDialogsSection,
};

const InGameUIPropsEditor: React.FC<PropsEditorProps> = props => {
    const Section = SECTIONS[props.element];
    return Section ? <Section {...props} /> : null;
};

export default InGameUIPropsEditor;
