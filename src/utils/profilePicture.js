const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 256 * 1024;
const IMAGE_SIZE = 256;

export function processProfilePicture(file) {
  if (!file) return Promise.reject(new Error('Choose a profile picture to upload.'));
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Choose a JPEG, PNG or WebP image.'));
  }
  if (file.size > MAX_FILE_SIZE) {
    return Promise.reject(new Error('Profile pictures must be smaller than 5 MB.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The selected image could not be read.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The selected image could not be read.'));
        return;
      }
      const image = new Image();
      image.onerror = () => reject(new Error('The selected file is not a valid image.'));
      image.onload = () => {
        if (!image.width || !image.height) {
          reject(new Error('The selected file is not a valid image.'));
          return;
        }
        const scale = Math.min(1, IMAGE_SIZE / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Your browser could not process this image.'));
          return;
        }

        try {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const picture = canvas.toDataURL('image/jpeg', 0.8);
          if (picture.length > MAX_OUTPUT_SIZE) {
            reject(new Error('This image could not be compressed enough. Choose another picture.'));
            return;
          }
          resolve(picture);
        } catch {
          reject(new Error('Your browser could not process this image.'));
        }
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
