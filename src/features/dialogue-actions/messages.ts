const invalidSave: Record<string, string> = {
    en: 'This dialogue save cannot be loaded. Your current game and saved slot have been kept.',
    de: 'Dieser Dialog-Spielstand kann nicht geladen werden. Dein aktuelles Spiel und der Speicherstand bleiben erhalten.',
    es: 'No se puede cargar este diálogo guardado. Tu partida actual y el archivo guardado se han conservado.',
    fr: 'Impossible de charger ce dialogue sauvegardé. Votre partie actuelle et votre sauvegarde sont conservées.',
    it: 'Impossibile caricare questo dialogo salvato. La partita attuale e il salvataggio sono stati mantenuti.',
    ja: 'この会話のセーブデータを読み込めません。現在のゲームとセーブデータはそのまま保持されます。',
    pt: 'Não foi possível carregar este diálogo salvo. O jogo atual e o arquivo salvo foram mantidos.',
    ru: 'Не удалось загрузить сохранённый диалог. Текущая игра и сохранение не изменены.',
    uk: 'Не вдалося завантажити збережений діалог. Поточна гра та збереження не змінені.',
    zh: '无法加载此对话存档。当前游戏和存档均已保留。',
    'zh-TW': '無法載入此對話存檔。目前遊戲和存檔均已保留。',
};
export const dialogueSaveMessage = (language = 'en') => invalidSave[language] ?? invalidSave[language.split('-')[0]] ?? invalidSave.en;
