import { Environment, Lightformer } from '@react-three/drei';

/** Softbox lighting shared by every 3D view. */
export default function Studio({ theme }) {
  return (
    <Environment key={theme} resolution={256} frames={1}>
      <color attach="background" args={[theme === 'dark' ? '#352a25' : '#8f7f68']} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 3 : 5} position={[0, 7, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[11, 5, 1]} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 1.8 : 3.4} position={[-8, 2, 4]} rotation={[0, Math.PI / 2.4, 0]} scale={[5, 9, 1]} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 1.3 : 2.4} color="#ffd9b8" position={[8, 1, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 8, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[0, 1, -9]} scale={[14, 2, 1]} />
    </Environment>
  );
}
