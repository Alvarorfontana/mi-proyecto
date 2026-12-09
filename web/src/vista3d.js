// Vista 3D del libro. El modelo es de irma-book (Fabio Santaniello Bruun, licencia MIT, ver book3d/LICENSE).
import { createBookViewer } from './book3d/BookViewer.js';

export function ver3d(caja, { ancho, alto, lomo, dura, color, envoltura }) {
  const visor = createBookViewer(caja, {
    width: ancho, height: alto, spine: Math.max(lomo, 3),
    binding: dura ? 'hardcover' : 'paperback',
    coverSurface: 'coatedMatte', coverColor: color,
    showText: false, headband: dura, autoRotateSpeed: 0.8,
  });
  visor.setImage('wrap', envoltura);
  return visor;
}
