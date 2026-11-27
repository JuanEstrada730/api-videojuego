import express from "express"
import cors from "cors"
import { createHash } from "crypto"

const app = express()
const PUERTO = 3000

app.use(cors())
app.use(express.json())

const CLASES = {
  guerrero: { vida: 120, ataque: 15, defensa: 12, velocidad: 8 },
  mago: { vida: 80, ataque: 20, defensa: 6, velocidad: 10 },
  arquero: { vida: 90, ataque: 17, defensa: 8, velocidad: 14 }
}

const HABILIDADES = {
  guerrero: { nombre: "Golpe poderoso", multiplicador: 1.6, ignoraDefensa: false },
  mago: { nombre: "Bola de fuego", multiplicador: 1.4, ignoraDefensa: true },
  arquero: { nombre: "Flecha certera", multiplicador: 1.3, ignoraDefensa: true }
}

const ACCIONES = ["atacar", "defender", "habilidad", "curar"]
const ESPERA_HABILIDAD = 2

const jugadores = []
const personajes = []
const partidas = []
let siguienteIdJugador = 1
let siguienteIdPersonaje = 1
let siguienteIdPartida = 1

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

function esEnteroPositivo(valor) {
  return Number.isInteger(valor) && valor > 0
}

function buscarJugador(id) {
  return jugadores.find((j) => j.id === id)
}

function buscarPersonaje(id) {
  return personajes.find((p) => p.id === id)
}

function buscarPartida(id) {
  return partidas.find((p) => p.id === id)
}

function personajeEnPartidaActiva(personajeId) {
  return partidas.some(
    (p) =>
      (p.estado === "pendiente" || p.estado === "en_curso") &&
      p.combatientes.some((c) => c.personajeId === personajeId)
  )
}

function crearCombatiente(personaje) {
  return {
    jugadorId: personaje.jugadorId,
    personajeId: personaje.id,
    nombre: personaje.nombre,
    clase: personaje.clase,
    nivel: personaje.nivel,
    vida: personaje.vida,
    vidaMaxima: personaje.vida,
    ataque: personaje.ataque,
    defensa: personaje.defensa,
    velocidad: personaje.velocidad,
    defendiendo: false,
    espera: 0
  }
}

function crearEnemigo() {
  const nombres = Object.keys(CLASES)
  const clase = nombres[Math.floor(Math.random() * nombres.length)]
  const base = CLASES[clase]
  return {
    jugadorId: 0,
    personajeId: 0,
    nombre: "Enemigo del sistema",
    clase,
    nivel: 1,
    vida: base.vida,
    vidaMaxima: base.vida,
    ataque: base.ataque,
    defensa: base.defensa,
    velocidad: base.velocidad,
    defendiendo: false,
    espera: 0
  }
}

function verPartida(partida) {
  return {
    id: partida.id,
    estado: partida.estado,
    creadorId: partida.creadorId,
    oponenteId: partida.oponenteId,
    contraSistema: partida.contraSistema,
    turnoDe: partida.turnoDe,
    numeroTurno: partida.historial.length + 1,
    ganadorId: partida.ganadorId,
    combatientes: partida.combatientes
  }
}

function resumenPartida(partida) {
  return {
    id: partida.id,
    estado: partida.estado,
    creadorId: partida.creadorId,
    oponenteId: partida.oponenteId,
    contraSistema: partida.contraSistema,
    jugadoresEnPartida: partida.combatientes.length
  }
}

function calcularDanio(atacante, objetivo, especial) {
  let danio
  if (especial) {
    const habilidad = HABILIDADES[atacante.clase]
    const defensa = habilidad.ignoraDefensa ? 0 : Math.floor(objetivo.defensa / 2)
    danio = Math.floor(atacante.ataque * habilidad.multiplicador) - defensa
  } else {
    danio = atacante.ataque - Math.floor(objetivo.defensa / 2)
  }
  danio = Math.max(1, danio)
  if (objetivo.defendiendo) {
    danio = Math.max(1, Math.floor(danio / 2))
  }
  return danio
}

function finalizarPartida(partida, ganador, perdedor) {
  partida.estado = "finalizada"
  partida.ganadorId = ganador.jugadorId
  partida.turnoDe = null
  const jugadorGanador = buscarJugador(ganador.jugadorId)
  const jugadorPerdedor = buscarJugador(perdedor.jugadorId)
  if (jugadorGanador) jugadorGanador.victorias++
  if (jugadorPerdedor) jugadorPerdedor.derrotas++
}

function aplicarAccion(partida, actor, objetivo, accion) {
  actor.defendiendo = false
  if (actor.espera > 0) actor.espera--

  let descripcion = ""
  let danio = 0
  let curacion = 0

  if (accion === "atacar") {
    danio = calcularDanio(actor, objetivo, false)
    objetivo.vida = Math.max(0, objetivo.vida - danio)
    descripcion = `${actor.nombre} atacó a ${objetivo.nombre} y le quitó ${danio} de vida.`
  }

  if (accion === "defender") {
    actor.defendiendo = true
    descripcion = `${actor.nombre} se puso en guardia y recibirá menos daño.`
  }

  if (accion === "habilidad") {
    danio = calcularDanio(actor, objetivo, true)
    objetivo.vida = Math.max(0, objetivo.vida - danio)
    actor.espera = ESPERA_HABILIDAD
    descripcion = `${actor.nombre} usó ${HABILIDADES[actor.clase].nombre} y le quitó ${danio} de vida a ${objetivo.nombre}.`
  }

  if (accion === "curar") {
    const vidaAntes = actor.vida
    actor.vida = Math.min(actor.vidaMaxima, actor.vida + Math.floor(actor.vidaMaxima * 0.25))
    curacion = actor.vida - vidaAntes
    descripcion = `${actor.nombre} se curó ${curacion} de vida.`
  }

  const evento = {
    turno: partida.historial.length + 1,
    jugadorId: actor.jugadorId,
    personaje: actor.nombre,
    accion,
    danio,
    curacion,
    descripcion,
    vidaActor: actor.vida,
    vidaObjetivo: objetivo.vida
  }
  partida.historial.push(evento)

  if (objetivo.vida <= 0) {
    finalizarPartida(partida, actor, objetivo)
    partida.historial.push({
      turno: partida.historial.length + 1,
      jugadorId: actor.jugadorId,
      personaje: actor.nombre,
      accion: "fin",
      danio: 0,
      curacion: 0,
      descripcion: `${objetivo.nombre} quedó derrotado. Gana ${actor.nombre}.`,
      vidaActor: actor.vida,
      vidaObjetivo: objetivo.vida
    })
  } else {
    partida.turnoDe = objetivo.jugadorId
  }

  return evento
}

function elegirAccionEnemigo(enemigo) {
  if (enemigo.vida < enemigo.vidaMaxima * 0.35 && Math.random() < 0.6) {
    return "curar"
  }
  if (enemigo.espera === 0 && Math.random() < 0.4) {
    return "habilidad"
  }
  if (Math.random() < 0.15) {
    return "defender"
  }
  return "atacar"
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

app.get("/api/characters", (req, res) => {
  res.json(personajes.filter((p) => p.jugadorId === req.jugador.id))
})

app.post("/api/characters", (req, res) => {
  const { nombre, clase } = req.body

  if (!nombre || typeof nombre !== "string" || nombre.trim() === "") {
    return res.status(400).json({ mensaje: "El personaje necesita un nombre." })
  }

  const claseElegida = String(clase || "").toLowerCase()
  if (!CLASES[claseElegida]) {
    return res.status(400).json({ mensaje: "La clase debe ser guerrero, mago o arquero." })
  }

  const base = CLASES[claseElegida]
  const personaje = {
    id: siguienteIdPersonaje++,
    jugadorId: req.jugador.id,
    nombre: nombre.trim(),
    clase: claseElegida,
    nivel: 1,
    vida: base.vida,
    ataque: base.ataque,
    defensa: base.defensa,
    velocidad: base.velocidad
  }
  personajes.push(personaje)

  res.status(201).json(personaje)
})

app.put("/api/characters/:id", (req, res) => {
  const personaje = buscarPersonaje(Number(req.params.id))
  if (!personaje) {
    return res.status(404).json({ mensaje: "El personaje no existe." })
  }

  if (personaje.jugadorId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Ese personaje no es tuyo." })
  }

  if (personajeEnPartidaActiva(personaje.id)) {
    return res.status(409).json({ mensaje: "El personaje está en una partida activa." })
  }

  const { nombre, nivel, vida, ataque, defensa, velocidad } = req.body

  if (nombre !== undefined && (typeof nombre !== "string" || nombre.trim() === "")) {
    return res.status(400).json({ mensaje: "El nombre no es válido." })
  }

  const numericos = { nivel, vida, ataque, defensa, velocidad }
  for (const campo in numericos) {
    if (numericos[campo] !== undefined && !esEnteroPositivo(numericos[campo])) {
      return res.status(400).json({ mensaje: `El campo ${campo} debe ser un entero mayor que 0.` })
    }
  }

  if (nombre !== undefined) personaje.nombre = nombre.trim()
  if (nivel !== undefined) personaje.nivel = nivel
  if (vida !== undefined) personaje.vida = vida
  if (ataque !== undefined) personaje.ataque = ataque
  if (defensa !== undefined) personaje.defensa = defensa
  if (velocidad !== undefined) personaje.velocidad = velocidad

  res.json(personaje)
})

app.delete("/api/characters/:id", (req, res) => {
  const personaje = buscarPersonaje(Number(req.params.id))
  if (!personaje) {
    return res.status(404).json({ mensaje: "El personaje no existe." })
  }

  if (personaje.jugadorId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Ese personaje no es tuyo." })
  }

  if (personajeEnPartidaActiva(personaje.id)) {
    return res.status(409).json({ mensaje: "El personaje está en una partida activa." })
  }

  personajes.splice(personajes.indexOf(personaje), 1)
  res.json({ mensaje: "Personaje eliminado." })
})

app.post("/api/games", (req, res) => {
  const { personajeId, oponenteId, contraSistema } = req.body

  const personaje = buscarPersonaje(Number(personajeId))
  if (!personaje) {
    return res.status(404).json({ mensaje: "El personaje no existe." })
  }

  if (personaje.jugadorId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Ese personaje no es tuyo." })
  }

  let oponente = null
  if (oponenteId !== undefined && oponenteId !== null) {
    oponente = buscarJugador(Number(oponenteId))
    if (!oponente) {
      return res.status(404).json({ mensaje: "El oponente no existe." })
    }
    if (oponente.id === req.jugador.id) {
      return res.status(400).json({ mensaje: "No puedes invitarte a ti mismo." })
    }
  }

  const partida = {
    id: siguienteIdPartida++,
    estado: "pendiente",
    creadorId: req.jugador.id,
    oponenteId: oponente ? oponente.id : null,
    contraSistema: contraSistema === true,
    turnoDe: null,
    ganadorId: null,
    combatientes: [crearCombatiente(personaje)],
    historial: []
  }

  if (partida.contraSistema) {
    const enemigo = crearEnemigo()
    partida.oponenteId = 0
    partida.combatientes.push(enemigo)
    partida.estado = "en_curso"
    const jugador = partida.combatientes[0]
    partida.turnoDe = enemigo.velocidad > jugador.velocidad ? 0 : jugador.jugadorId
    partidas.push(partida)

    if (partida.turnoDe === 0) {
      const accion = elegirAccionEnemigo(enemigo)
      aplicarAccion(partida, enemigo, jugador, accion)
    }

    return res.status(201).json(verPartida(partida))
  }

  partidas.push(partida)
  res.status(201).json(verPartida(partida))
})

app.get("/api/games", (req, res) => {
  const { estado } = req.query
  let lista = partidas

  if (estado) {
    lista = lista.filter((p) => p.estado === estado)
  }

  res.json(lista.map(resumenPartida))
})

app.get("/api/games/:id/history", (req, res) => {
  const partida = buscarPartida(Number(req.params.id))
  if (!partida) {
    return res.status(404).json({ mensaje: "La partida no existe." })
  }
  res.json(partida.historial)
})

app.get("/api/games/:id", (req, res) => {
  const partida = buscarPartida(Number(req.params.id))
  if (!partida) {
    return res.status(404).json({ mensaje: "La partida no existe." })
  }
  res.json(verPartida(partida))
})

app.post("/api/games/:id/join", (req, res) => {
  const partida = buscarPartida(Number(req.params.id))
  if (!partida) {
    return res.status(404).json({ mensaje: "La partida no existe." })
  }

  if (partida.estado !== "pendiente") {
    return res.status(409).json({ mensaje: "Esta partida ya no está disponible." })
  }

  if (partida.creadorId === req.jugador.id) {
    return res.status(400).json({ mensaje: "No puedes unirte a tu propia partida." })
  }

  if (partida.oponenteId !== null && partida.oponenteId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Esta partida es una invitación para otro jugador." })
  }

  const personaje = buscarPersonaje(Number(req.body.personajeId))
  if (!personaje) {
    return res.status(404).json({ mensaje: "El personaje no existe." })
  }

  if (personaje.jugadorId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Ese personaje no es tuyo." })
  }

  const creador = partida.combatientes[0]
  const rival = crearCombatiente(personaje)
  partida.combatientes.push(rival)
  partida.oponenteId = req.jugador.id
  partida.estado = "en_curso"
  partida.turnoDe = rival.velocidad > creador.velocidad ? rival.jugadorId : creador.jugadorId

  res.json(verPartida(partida))
})

app.post("/api/games/:id/cancel", (req, res) => {
  const partida = buscarPartida(Number(req.params.id))
  if (!partida) {
    return res.status(404).json({ mensaje: "La partida no existe." })
  }

  const participa = partida.combatientes.some((c) => c.jugadorId === req.jugador.id)
  if (!participa) {
    return res.status(403).json({ mensaje: "No participas en esta partida." })
  }

  if (partida.estado === "finalizada" || partida.estado === "cancelada") {
    return res.status(409).json({ mensaje: "La partida ya terminó." })
  }

  if (partida.estado === "pendiente" && partida.creadorId !== req.jugador.id) {
    return res.status(403).json({ mensaje: "Solo el creador puede cancelar una partida pendiente." })
  }

  partida.estado = "cancelada"
  partida.turnoDe = null
  res.json(verPartida(partida))
})

app.post("/api/games/:id/actions", (req, res) => {
  const partida = buscarPartida(Number(req.params.id))
  if (!partida) {
    return res.status(404).json({ mensaje: "La partida no existe." })
  }

  const actor = partida.combatientes.find((c) => c.jugadorId === req.jugador.id)
  if (!actor) {
    return res.status(403).json({ mensaje: "No participas en esta partida." })
  }

  if (partida.estado !== "en_curso") {
    return res.status(409).json({ mensaje: `La partida está ${partida.estado}, no se pueden hacer acciones.` })
  }

  const accion = String(req.body.accion || "").toLowerCase()
  if (!ACCIONES.includes(accion)) {
    return res.status(400).json({ mensaje: "La acción debe ser atacar, defender, habilidad o curar." })
  }

  if (partida.turnoDe !== req.jugador.id) {
    return res.status(403).json({ mensaje: "No es tu turno." })
  }

  if (actor.vida <= 0) {
    return res.status(409).json({ mensaje: "Tu personaje está derrotado y no puede actuar." })
  }

  if (accion === "habilidad" && actor.espera > 0) {
    return res.status(409).json({
      mensaje: `La habilidad especial estará lista en ${actor.espera} turno(s) tuyos.`
    })
  }

  const objetivo = partida.combatientes.find((c) => c.jugadorId !== req.jugador.id)
  const evento = aplicarAccion(partida, actor, objetivo, accion)
  const eventos = [evento]

  if (partida.estado === "en_curso" && partida.turnoDe === 0) {
    const accionEnemigo = elegirAccionEnemigo(objetivo)
    eventos.push(aplicarAccion(partida, objetivo, actor, accionEnemigo))
  }

  res.json({ eventos, partida: verPartida(partida) })
})

app.listen(PUERTO, () => {
  console.log(`Servidor corriendo en http://localhost:${PUERTO}`)
})
