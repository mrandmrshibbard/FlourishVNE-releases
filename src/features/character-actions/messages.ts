const messages: Record<string, string> = {
    en: 'This encounter save cannot be loaded. Your current game and saved slot have been kept.',
    de: 'Dieser Begegnungs-Spielstand kann nicht geladen werden. Dein aktuelles Spiel und der Speicherstand bleiben erhalten.',
    es: 'No se puede cargar este encuentro guardado. Tu partida actual y el archivo guardado se han conservado.',
    fr: 'Impossible de charger cette rencontre sauvegardée. Votre partie actuelle et votre sauvegarde sont conservées.',
    it: 'Impossibile caricare questo incontro salvato. La partita attuale e il salvataggio sono stati mantenuti.',
    ja: 'この出会いのセーブデータを読み込めません。現在のゲームとセーブデータはそのまま保持されます。',
    pt: 'Não foi possível carregar este encontro salvo. O jogo atual e o arquivo salvo foram mantidos.',
    ru: 'Не удалось загрузить сохранённую встречу. Текущая игра и сохранение не изменены.',
    uk: 'Не вдалося завантажити збережену зустріч. Поточна гра та збереження не змінені.',
    zh: '无法加载此相遇存档。当前游戏和存档均已保留。',
    'zh-TW': '無法載入此相遇存檔。目前遊戲和存檔均已保留。',
};
export const characterSaveMessage = (language = 'en') => messages[language] ?? messages[language.split('-')[0]] ?? messages.en;
