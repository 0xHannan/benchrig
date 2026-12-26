import { Environment, Lightformer } from '@react-three/drei';

/** Softbox lighting shared by every 3D view. */
export default function Studio({ theme }) {
  return (
    <Environment key={theme} resolution={256} frames={1}>
      <color attach="background" args={[theme === 'dark' ? '#0b0d10' : '#aeb6bd']} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 5 : 3.4} position={[0, 7, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[11, 5, 1]} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 3.2 : 2} position={[-8, 2, 4]} rotation={[0, Math.PI / 2.4, 0]} scale={[5, 9, 1]} />
      <Lightformer form="rect" intensity={theme === 'dark' ? 2.4 : 1.4} color="#ffc9b0" position={[8, 1, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 8, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[0, 1, -9]} scale={[14, 2, 1]} />
    </Environment>
  );
}
