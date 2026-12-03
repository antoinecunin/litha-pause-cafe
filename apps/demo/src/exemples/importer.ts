/** Import simulé de 8 fichiers : `avancer` reçoit la progression réelle, de 0 à 100. */
export async function importer(avancer: (pourcent: number) => void): Promise<void> {
  for (let fichier = 1; fichier <= 8; fichier++) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    avancer((fichier / 8) * 100);
  }
}
