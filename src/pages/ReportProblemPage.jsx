import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createReport, getAed, toGeoPoint } from "../services/aedService";
import { photoToDataUrl } from "../lib/image";

const PROBLEM_TYPES = [
  ["missing", "AED-ul lipsește"],
  ["defect", "AED-ul este defect"],
  ["inaccessible", "AED-ul nu este accesibil"],
  ["wrong_hours", "Programul este greșit"],
];
const MIN_DESCRIPTION = 10;

export default function ReportProblemPage() {
  const { aedId } = useParams();
  const { user } = useAuth();
  const [aed, setAed] = useState(undefined);
  const [form, setForm] = useState({ type: "", description: "", photo: null });
  const [errors, setErrors] = useState([]);
  const [state, setState] = useState("editing");

  useEffect(() => {
    getAed(aedId).then(setAed).catch(() => setAed(null));
  }, [aedId]);

  function validate() {
    const problems = [];
    if (!form.type) problems.push("Alege tipul problemei.");
    if (form.description.trim().length < MIN_DESCRIPTION) problems.push(`Descrierea trebuie să aibă cel puțin ${MIN_DESCRIPTION} caractere.`);
    if (form.photo && !form.photo.type.startsWith("image/")) problems.push("Fișierul trebuie să fie o imagine.");
    return problems;
  }

  async function submit(event) {
    event.preventDefault();
    const problems = validate();
    setErrors(problems);
    if (problems.length) return;
    setState("sending");
    try {
      await createReport({
        type: form.type,
        aedId,
        location: toGeoPoint(aed),
        description: form.description.trim(),
        photoUrl: form.photo ? await photoToDataUrl(form.photo) : "",
        userId: user.uid,
      });
      setState("sent");
    } catch (error) {
      setErrors([`Raportarea nu a putut fi trimisă: ${error.message}`]);
      setState("editing");
    }
  }

  if (aed === undefined) return <p className="page">Se încarcă...</p>;
  if (aed === null) return <p className="page">AED-ul nu a fost găsit. <Link to="/">Înapoi la hartă</Link></p>;

  if (state === "sent") {
    return (
      <div className="page form">
        <h2>Mulțumim!</h2>
        <p>Raportarea pentru {aed.name} a fost trimisă și așteaptă validarea unui administrator.</p>
        <Link to="/">Înapoi la hartă</Link>
      </div>
    );
  }

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  return (
    <form className="page form" onSubmit={submit} noValidate>
      <h2>Raportează o problemă</h2>
      <p><strong>{aed.name}</strong>{aed.address && `, ${aed.address}`}</p>
      <fieldset className="choices">
        <legend>Tipul problemei</legend>
        {PROBLEM_TYPES.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="type" value={value} checked={form.type === value} onChange={update("type")} />
            {label}
          </label>
        ))}
      </fieldset>
      <textarea placeholder="Descrie problema" rows={4} value={form.description} onChange={update("description")} />
      <label>
        Poză (opțional):{" "}
        <input type="file" accept="image/*" onChange={(e) => setForm({ ...form, photo: e.target.files[0] ?? null })} />
      </label>
      {errors.map((error) => <p key={error} className="error">{error}</p>)}
      <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Se trimite..." : "Trimite raportarea"}</button>
      <Link to="/">Renunță</Link>
    </form>
  );
}
