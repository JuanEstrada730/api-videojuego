import express from "express"
import cors from "cors"
import { createHash } from "crypto"

const app = express()
const PUERTO = 3000

app.use(cors())
app.use(express.json())

const jugadores = []
let siguienteIdJugador = 1

function cifrar(contrasena) {
  return createHash("sha256").update(contrasena).digest("hex")
}

function datosJugador(jugador) {
  return {
    id: jugador.id,
    nombre: jugador.nombre,
    correo: jugador.correo,
    victorias: jugador.victorias,
    derrotas: jugador.derrotas
  }
}

function buscarJugador(id) {
  return jugadores.find((j) => j.id === id)
}

app.get("/api/estado", (req, res) => {
  res.json({ mensaje: "La API está funcionando" })
})

app.post("/api/register", (req, res) => {
  const { nombre, correo, contrasena } = req.body

  if (!nombre || !correo || !contrasena) {
    return res.status(400).json({ mensaje: "Faltan datos para registrarse." })
  }

  if (typeof nombre !== "string" || typeof correo !== "string" || typeof contrasena !== "string") {
    return res.status(400).json({ mensaje: "Los datos deben ser texto." })
  }

  if (!correo.includes("@")) {
    return res.status(400).json({ mensaje: "El correo no es válido." })
  }

  if (contrasena.length < 4) {
    return res.status(400).json({ mensaje: "La contraseña debe tener al menos 4 caracteres." })
  }

  const existe = jugadores.find((j) => j.correo === correo)
  if (existe) {
    return res.status(409).json({ mensaje: "Ese correo ya está registrado." })
  }

  const jugador = {
    id: siguienteIdJugador++,
    nombre,
    correo,
    contrasena: cifrar(contrasena),
    victorias: 0,
    derrotas: 0
  }
  jugadores.push(jugador)

  res.status(201).json(datosJugador(jugador))
})

app.post("/api/login", (req, res) => {
  const { correo, contrasena } = req.body

  const jugador = jugadores.find(
    (j) => j.correo === correo && j.contrasena === cifrar(String(contrasena || ""))
  )

  if (!jugador) {
    return res.status(401).json({ mensaje: "Correo o contraseña incorrectos." })
  }

  res.json(datosJugador(jugador))
})

function autenticar(req, res, next) {
  const id = Number(req.headers["id-jugador"])
  const jugador = buscarJugador(id)

  if (!jugador) {
    return res.status(401).json({ mensaje: "Debes iniciar sesión. Envía el encabezado id-jugador." })
  }

  req.jugador = jugador
  next()
}

app.use("/api", autenticar)

app.get("/api/players", (req, res) => {
  res.json(jugadores.map(datosJugador))
})

app.get("/api/players/:id/statistics", (req, res) => {
  const jugador = buscarJugador(Number(req.params.id))
  if (!jugador) {
    return res.status(404).json({ mensaje: "El jugador no existe." })
  }

  const jugadas = jugador.victorias + jugador.derrotas
  const porcentaje = jugadas === 0 ? 0 : Math.round((jugador.victorias / jugadas) * 100)

  res.json({
    jugadorId: jugador.id,
    nombre: jugador.nombre,
    victorias: jugador.victorias,
    derrotas: jugador.derrotas,
    partidasJugadas: jugadas,
    porcentajeVictorias: porcentaje
  })
})

app.get("/api/players/:id", (req, res) => {
  const jugador = buscarJugador(Number(req.params.id))
  if (!jugador) {
    return res.status(404).json({ mensaje: "El jugador no existe." })
  }
  res.json(datosJugador(jugador))
})

app.put("/api/players/:id", (req, res) => {
  const jugador = buscarJugador(Number(req.params.id))
  if (!jugador) {
    return res.status(404).json({ mensaje: "El jugador no existe." })
  }

  if (jugador.id !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Solo puedes actualizar tu propio perfil." })
  }

  const { nombre, correo, contrasena } = req.body

  if (nombre !== undefined) {
    if (typeof nombre !== "string" || nombre.trim() === "") {
      return res.status(400).json({ mensaje: "El nombre no es válido." })
    }
  }

  if (correo !== undefined) {
    if (typeof correo !== "string" || !correo.includes("@")) {
      return res.status(400).json({ mensaje: "El correo no es válido." })
    }
    const repetido = jugadores.find((j) => j.correo === correo && j.id !== jugador.id)
    if (repetido) {
      return res.status(409).json({ mensaje: "Ese correo ya está registrado." })
    }
  }

  if (contrasena !== undefined) {
    if (typeof contrasena !== "string" || contrasena.length < 4) {
      return res.status(400).json({ mensaje: "La contraseña debe tener al menos 4 caracteres." })
    }
  }

  if (nombre !== undefined) jugador.nombre = nombre.trim()
  if (correo !== undefined) jugador.correo = correo
  if (contrasena !== undefined) jugador.contrasena = cifrar(contrasena)

  res.json(datosJugador(jugador))
})

app.listen(PUERTO, () => {
  console.log(`Servidor corriendo en http://localhost:${PUERTO}`)
})
