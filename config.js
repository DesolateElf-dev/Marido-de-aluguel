// Configuração do app. Os dados abaixo vêm do Console do Firebase:
// Configurações do projeto > Geral > Seus apps > App da Web > "Configuração do SDK".
// Eles NÃO são segredos (o Firebase foi feito para expô-los no navegador);
// quem protege os dados são as regras do Firestore e o login.
window.APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCdtecyac-JkaO6sa9ko2dRWqQ8o7luHic",
    authDomain: "agenda-reparos.firebaseapp.com",
    projectId: "agenda-reparos",
    storageBucket: "agenda-reparos.firebasestorage.app",
    messagingSenderId: "12770830065",
    appId: "1:12770830065:web:92b9d779967cb697d26b50"
  },
  // Opcional: se usar um domínio próprio em vez de *.github.io, coloque-o aqui
  // para que ele seja tratado como ambiente produtivo (ex.: "reparos.meudominio.com.br").
  dominioProducao: "",
  // Só para testes locais com os emuladores do Firebase (veja MANUAL_DO_DESENVOLVEDOR.md). Nunca publique com true.
  emulador: false
};
