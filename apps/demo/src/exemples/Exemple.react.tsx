import { LithaCoffeeLoader } from "litha-pause-cafe/react";
import { useState } from "react";
import { importer } from "./importer";

export function Exemple() {
  const [ouvert, setOuvert] = useState(false);
  const [progression, setProgression] = useState(0);

  const lancer = async () => {
    setProgression(0);
    setOuvert(true);
    await importer(setProgression);
  };

  return (
    <>
      <button type="button" onClick={lancer}>
        Importer les fichiers
      </button>
      <LithaCoffeeLoader
        open={ouvert}
        progress={progression}
        drink="latte-macchiato"
        onClose={() => setOuvert(false)}
      />
    </>
  );
}
