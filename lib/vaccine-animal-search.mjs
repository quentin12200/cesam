/** Search accepts one free-text term or a comma-separated list of exact working numbers. */
export function correspondRechercheAnimal(ligne, recherche) {
 const terme=recherche.trim().toLocaleLowerCase("fr");
 if(!terme)return true;
 const numero=ligne.nutrav.toLocaleLowerCase("fr");
 if(terme.includes(","))return terme.split(",").map(s=>s.trim()).filter(Boolean).includes(numero);
 return (numero+" "+(ligne.nom??"").toLocaleLowerCase("fr")).includes(terme);
}
