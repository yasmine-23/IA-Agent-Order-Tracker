// Propriétaire : R3 (textes relus par l'équipe Marketing)
// Messages FIXES : aucun n'est rédigé par le modèle. Ils ne contiennent ni date,
// ni numéro, ni promesse d'intervention, ni téléphone, ni e-mail.

const FIXED = {
  ai_intro:
    "Bonjour, je suis l'assistant IA de Bullman Equipment. Je réponds aux questions sur le suivi de vos commandes ; un membre de l'équipe prend le relais dès que c'est nécessaire.",
  non_text: 'Je ne peux lire que du texte pour le moment. Pouvez-vous écrire votre demande ?',
  rate_limited:
    'Vous avez envoyé beaucoup de messages en peu de temps. Merci de patienter quelques minutes avant de réessayer.',
  ask_both:
    "Pour retrouver votre commande, j'ai besoin de son numéro (format S00000, il figure sur votre confirmation) et de l'adresse e-mail utilisée lors de la commande.",
  ask_order_ref:
    'Merci. Pouvez-vous aussi me donner le numéro de la commande (format S00000, il figure sur votre confirmation) ?',
  ask_email:
    "Merci. Pouvez-vous aussi me donner l'adresse e-mail utilisée lors de la commande ?",
  ask_one_order: 'Je ne peux rechercher qu\'une commande à la fois. Laquelle souhaitez-vous suivre ?',
  not_found:
    "Je ne trouve pas de commande correspondant à ces informations. Vérifiez le numéro (format S00000) et l'adresse e-mail utilisée lors de la commande.",
  locked:
    'Pour protéger les données de nos clients, je ne peux plus rechercher cette commande depuis cette conversation. Un membre de l\'équipe va reprendre votre demande.',
  handoff_sensitive:
    'Votre demande doit être traitée par un membre de notre équipe. Je la lui ai transmise : il vous répondra directement ici.',
  handoff_cancelled:
    'Cette commande nécessite l\'intervention d\'un membre de notre équipe. Je lui ai transmis votre demande : il vous répondra directement ici.',
  handoff_generic: 'Je transmets votre message à un membre de l\'équipe, qui vous répondra ici.',
  clarify:
    "Je peux vous aider à suivre une commande Bullman Equipment. Indiquez-moi votre numéro de commande (format S00000) et l'adresse e-mail utilisée lors de la commande.",
  thanks: 'Avec plaisir ! N\'hésitez pas si vous avez une autre question.',
  maintenance_ask:
    "Je vais transmettre votre demande d'assistance à notre équipe technique. Pour l'aider, pouvez-vous m'indiquer en un seul message : le produit concerné, votre numéro de commande (S00000) et une description du problème ? Je ne peux pas recevoir de photo : décrivez ce que vous constatez.",
  maintenance_done:
    'Merci, j\'ai transmis votre demande à notre équipe technique. Je ne peux pas établir de diagnostic : un technicien vous répondra ici.',
  blocked_reply: 'Un conseiller vérifie votre demande et vous répond ici très rapidement.',
  pending_validation:
    'J\'ai trouvé votre commande. Un conseiller vérifie la réponse avant de vous l\'envoyer, vous la recevrez ici très rapidement.',
  service_unavailable:
    'Je ne peux pas consulter votre commande pour le moment. Un conseiller a été prévenu et vous répond ici.',
  satisfaction_question: 'Êtes-vous satisfait de cette réponse ?',
  satisfaction_text_hint: 'Êtes-vous satisfait de cette réponse ? Répondez Oui ou Non.',
  satisfied: 'Merci pour votre retour ! N\'hésitez pas si vous avez une autre question.',
  ask_reason: 'Je suis désolé que cette réponse ne vous convienne pas. Pouvez-vous m\'en dire la raison ?',
  apology_handover:
    'Merci pour ces précisions, et toutes nos excuses. Un responsable prend le relais et vous répond ici.',
  manager_prefix: 'Message de l\'équipe Bullman Equipment :',
};

function fixed(key) {
  if (!Object.prototype.hasOwnProperty.call(FIXED, key)) {
    throw new Error(`Message fixe inconnu : ${key}`);
  }
  return FIXED[key];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FIXED, fixed };
}
