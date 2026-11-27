# API de videojuego por turnos

API REST hecha con Node y Express para un juego de combate por turnos. Los jugadores se registran, crean personajes (guerrero, mago o arquero) y pelean contra otro jugador o contra un enemigo que controla el servidor. El servidor valida cada jugada y decide quién gana. No tiene base de datos: todo se guarda en memoria, así que al apagar el servidor se borra.

## Cómo correrlo

```
npm install
npm start
```

El servidor queda en http://localhost:3000. Para ver que está vivo: http://localhost:3000/api/estado

## Cómo se usa

Primero se hace `POST /api/register` y `POST /api/login`. El login devuelve el `id` del jugador. En todas las demás rutas hay que mandar ese id en el encabezado `id-jugador`. Sin ese encabezado la API responde 401.

## Endpoints

| Método | Ruta | Para qué sirve |
| --- | --- | --- |
| POST | /api/register | Registrar usuario |
| POST | /api/login | Iniciar sesión |
| GET | /api/players | Listar jugadores |
| GET | /api/players/:id | Ver un jugador |
| PUT | /api/players/:id | Actualizar el perfil propio |
| GET | /api/players/:id/statistics | Victorias y derrotas |
| GET | /api/characters | Ver mis personajes |
| POST | /api/characters | Crear personaje |
| PUT | /api/characters/:id | Actualizar personaje |
| DELETE | /api/characters/:id | Eliminar personaje |
| POST | /api/games | Crear partida |
| GET | /api/games | Listar partidas (se puede filtrar con `?estado=pendiente`) |
| GET | /api/games/:id | Ver el estado de una partida |
| POST | /api/games/:id/join | Unirse a una partida |
| POST | /api/games/:id/actions | Ejecutar una acción del turno |
| GET | /api/games/:id/history | Historial de la partida |
| POST | /api/games/:id/cancel | Cancelar una partida |

Los últimos endpoints (`PUT` y `GET` de un jugador y `cancel`) no están en la lista del enunciado, pero hacían falta para cumplir "actualizar perfil", "consultar información del jugador" y el estado "cancelada".

## Ejemplos de cuerpos

Registrar: `{ "nombre": "Ana", "correo": "ana@correo.com", "contrasena": "1234" }`

Crear personaje: `{ "nombre": "Thor", "clase": "guerrero" }`

Crear partida contra otro jugador: `{ "personajeId": 1 }` (con `"oponenteId": 2` si se quiere invitar a alguien en concreto)

Crear partida contra el sistema: `{ "personajeId": 1, "contraSistema": true }`

Unirse: `{ "personajeId": 2 }`

Acción: `{ "accion": "atacar" }`. Las acciones son atacar, defender, habilidad y curar.

## Clases

| Clase | Vida | Ataque | Defensa | Velocidad | Habilidad especial |
| --- | --- | --- | --- | --- | --- |
| Guerrero | 120 | 15 | 12 | 8 | Golpe poderoso (1.6 veces el ataque) |
| Mago | 80 | 20 | 6 | 10 | Bola de fuego (1.4 veces el ataque, ignora la defensa) |
| Arquero | 90 | 17 | 8 | 14 | Flecha certera (1.3 veces el ataque, ignora la defensa) |

## Reglas del combate

- Empieza el personaje con más velocidad.
- Solo puede jugar quien tenga el turno, y después de cada acción válida el turno cambia.
- Atacar quita ataque menos la mitad de la defensa del rival (mínimo 1).
- Defender hace que el siguiente golpe recibido haga la mitad de daño.
- La habilidad especial hace más daño, pero después de usarla hay que esperar dos turnos propios para repetirla.
- Curar recupera el 25% de la vida máxima y nunca pasa del máximo.
- Si la vida llega a 0 el personaje queda derrotado, la partida pasa a finalizada y el servidor guarda al ganador y actualiza las estadísticas.
- Estados de una partida: pendiente, en_curso, finalizada y cancelada.

## Códigos de respuesta

200 y 201 cuando sale bien, 400 si faltan datos o son inválidos, 401 si no hay sesión, 403 si no es tu turno o el recurso no es tuyo, 404 si no existe y 409 si el estado no lo permite (por ejemplo, actuar en una partida finalizada).

## Archivos

```
api-videojuego
├── server.js
├── package.json
└── README.md
```
