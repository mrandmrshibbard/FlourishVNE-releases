export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    const sizeMB = file.size / 1024 / 1024;
    
    console.log('[FileReader] Reading file:', {
      name: file.name,
      size: file.size,
      sizeMB: sizeMB.toFixed(2) + ' MB',
      type: file.type
    });
    
    if (sizeMB > 50) {
      console.warn(`[FileReader] WARNING: Large file detected (${sizeMB.toFixed(2)} MB). This may cause performance issues.`);
    }
    
    reader.readAsDataURL(file);
    
    reader.onload = () => {
      const result = reader.result as string;
      console.log('[FileReader] Success:', {
        name: file.name,
        resultLength: result.length,
        resultSizeMB: (result.length / 1024 / 1024).toFixed(2) + ' MB',
        resultPreview: result.substring(0, 100)
      });
      resolve(result);
    };
    
    reader.onerror = (error) => {
      console.error('[FileReader] Error reading file:', file.name, error);
      reject(error);
    };
    
    reader.onabort = () => {
      console.error('[FileReader] File reading aborted:', file.name);
      reject(new Error('File reading aborted'));
    };
  });
};
