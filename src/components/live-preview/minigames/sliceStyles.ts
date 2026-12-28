import React from 'react';

export function sliceCellStyle(url: string, cols: number, rows: number, col: number, row: number): React.CSSProperties {
    return {
        backgroundImage: `url("${url}")`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${cols <= 1 ? 0 : (col / (cols - 1)) * 100}% ${rows <= 1 ? 0 : (row / (rows - 1)) * 100}%`,
        backgroundRepeat: 'no-repeat',
    };
}
