import { app } from "./routes.js";
const port = Number(process.env.PORT ?? 3100);
app.listen(port, () => console.log("API listening on port " + port));
