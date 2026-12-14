import "./catalogs.server";
import { getMessages } from "./messages";
import { getRequestLocale } from "./server";
import { txFor } from "./tx";

/**
 * `tx` / `txn` pour un composant SERVEUR, dans la langue de la requête (cookie de langue, sinon `Accept-Language`) :
 *
 *   export default async function Page() {
 *     const { tx } = await getTx();
 *     return <h1>{tx("screens.common.accesRefuse")}</h1>;
 *   }
 *
 * Le `tx()` global ne connaît la langue que dans les composants clients ; appelé dans un composant serveur, il rend le français.
 */
export async function getTx() {
  return txFor(getMessages(await getRequestLocale()));
}
