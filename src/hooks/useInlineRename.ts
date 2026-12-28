import React, { useState, useEffect } from 'react';

export function useInlineRename(
    currentName: string,
    onCommit: (name: string) => void,
) {
    const [value, setValue] = useState(currentName);

    useEffect(() => { setValue(currentName); }, [currentName]);

    const inputProps = {
        value,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
        onBlur: () => onCommit(value),
        onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter') { onCommit(value); }
            else if (e.key === 'Escape') { setValue(currentName); onCommit(currentName); }
        },
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
        autoFocus: true as const,
    };

    return { value, setValue, inputProps };
}
