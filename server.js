import express from "express"
import cors from "cors"

const app = express()
const PUERTO = 3000

app.use(cors())
app.use(express.json())

app.get("/api/estado", (req, res) => {
  res.json({ mensaje: "La API está funcionando" })
})

app.listen(PUERTO, () => {
  console.log(`Servidor corriendo en http://localhost:${PUERTO}`)
})
