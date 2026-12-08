export default function Home() {
  return <main className="min-h-screen grid place-items-center"><div className="card">
    <h1 className="text-2xl font-bold mb-4">Emergency Care Platform</h1>
    <p className="mb-2"><a className="text-blue-400 underline" href="/login">Login</a></p>
    <p><a className="text-blue-400 underline" href="/call-centre">Call centre</a> | <a className="text-blue-400 underline" href="/hospital">Hospital</a></p>
  </div></main>;
}
