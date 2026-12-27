import { useEffect, useRef } from 'react';
import type { MascotMood } from '../shared/ui/Tinta';
import { animateLoginPets } from './animateLoginPets';
import './LoginPets.css';

export type PetPose = MascotMood | 'attentive';

export function LoginPets({ pose }: { pose: PetPose }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const currentPose = useRef(pose);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    currentPose.current = pose;
    redraw.current();
  }, [pose]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const animation = animateLoginPets(element, () => currentPose.current);
    if (!animation) return;
    redraw.current = animation.draw;
    return animation.stop;
  }, []);

  return <canvas className="login-pets" width="1080" height="696" aria-hidden="true" data-pose={pose} ref={canvas} />;
}
