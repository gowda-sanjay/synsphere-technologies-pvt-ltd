import { Component, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { AdaptiveDpr } from '@react-three/drei/core/AdaptiveDpr.js'
import { MathUtils } from 'three'

class SceneErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('Synsphere 3D hero failed to render; showing the static visual instead:', error)
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function ConnectedSculpture() {
  const sculpture = useRef(null)
  const phase = useRef(0)

  useFrame(({ pointer }, delta) => {
    if (!sculpture.current) return
    phase.current += delta * 0.8
    sculpture.current.rotation.y += delta * 0.12
    sculpture.current.rotation.x = MathUtils.damp(sculpture.current.rotation.x, pointer.y * 0.12, 2, delta)
    sculpture.current.rotation.z = MathUtils.damp(sculpture.current.rotation.z, -pointer.x * 0.12, 2, delta)
    sculpture.current.position.y = Math.sin(phase.current) * 0.08
  })

  return (
    <group ref={sculpture}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.76, 2]} />
          <meshPhysicalMaterial
            color="#DDE3EC"
            metalness={0.78}
            roughness={0.23}
            clearcoat={0.95}
            clearcoatRoughness={0.16}
          />
        </mesh>
        <mesh rotation={[0.8, 0.2, 0.15]}>
          <torusGeometry args={[1.15, 0.018, 12, 128]} />
          <meshStandardMaterial color="#087BFF" metalness={0.72} roughness={0.24} />
        </mesh>
        <mesh rotation={[1.25, 0.75, -0.5]}>
          <torusGeometry args={[1.38, 0.012, 10, 128]} />
          <meshStandardMaterial color="#00D9FF" metalness={0.62} roughness={0.27} />
        </mesh>
        <mesh rotation={[0.15, 0.85, 1.05]}>
          <torusGeometry args={[0.98, 0.009, 8, 128]} />
          <meshStandardMaterial color="#A9BBD0" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[1.03, 0.47, 0.1]} scale={0.12}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00A7D8" emissiveIntensity={0.3} metalness={0.25} roughness={0.2} />
        </mesh>
        <mesh position={[-0.74, -0.8, 0.36]} scale={0.09}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial color="#087BFF" emissive="#087BFF" emissiveIntensity={0.22} metalness={0.3} roughness={0.22} />
        </mesh>
        <mesh position={[0.18, 1.2, -0.4]} scale={0.065}>
          <sphereGeometry args={[1, 20, 20]} />
          <meshStandardMaterial color="#FFFFFF" metalness={0.35} roughness={0.16} />
        </mesh>
    </group>
  )
}

function Scene() {
  return (
    <>
      <AdaptiveDpr pixelated />
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 5, 5]} intensity={2.2} color="#FFFFFF" />
      <pointLight position={[-4, 1, 3]} intensity={35} color="#087BFF" />
      <pointLight position={[3, -2, -3]} intensity={24} color="#00D9FF" />
      <ConnectedSculpture />
    </>
  )
}

export default function ThreeHero({ fallback }) {
  return (
    <div className="three-hero" role="img" aria-label="Floating metallic and blue connected sculpture">
      <SceneErrorBoundary fallback={fallback}>
        <Canvas
          aria-label="Animated 3D SynSphere technology sculpture"
          camera={{ position: [0, 0, 4.1], fov: 40 }}
          dpr={[1, 1.5]}
          gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
          performance={{ min: 0.65 }}
        >
          <Scene />
        </Canvas>
      </SceneErrorBoundary>
    </div>
  )
}
