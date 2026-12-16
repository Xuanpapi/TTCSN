const imagesByCode = {
  std: '/images/room-standard.jpg',
  standard: '/images/room-standard.jpg',
  dlx: '/images/room-deluxe.jpg',
  deluxe: '/images/room-deluxe.jpg',
  ste: '/images/room-suite.jpg',
  suite: '/images/room-suite.jpg',
};

const fallbackImages = ['/images/room-standard.jpg', '/images/room-deluxe.jpg', '/images/room-suite.jpg'];

export function getRoomFallbackImage(room, index = 0) {
  return imagesByCode[room?.code?.toLowerCase()] || fallbackImages[index % fallbackImages.length];
}

export function getRoomImage(room, index = 0) {
  const apiImage = Array.isArray(room?.images) ? room.images.find((image) => typeof image === 'string' && image.trim()) : null;
  return apiImage || getRoomFallbackImage(room, index);
}
