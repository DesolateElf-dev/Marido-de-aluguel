// Configuração do app. Os dados abaixo vêm do Console do Firebase:
// Configurações do projeto > Geral > Seus apps > App da Web > "Configuração do SDK".
// Eles NÃO são segredos (o Firebase foi feito para expô-los no navegador);
// quem protege os dados são as regras do Firestore e o login.
window.APP_CONFIG = {
  firebase: {
    apiKey: "COLE_AQUI_A_API_KEY",
    authDomain: "SEU-PROJETO.firebaseapp.com",
    projectId: "SEU-PROJETO",
    storageBucket: "SEU-PROJETO.appspot.com",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:0000000000000000"
  },
  // Opcional: se usar um domínio próprio em vez de *.github.io, coloque-o aqui
  // para que ele seja tratado como ambiente produtivo (ex.: "reparos.meudominio.com.br").
  dominioProducao: "",
  // Só para testes locais com os emuladores do Firebase (veja MANUAL_DO_DESENVOLVEDOR.md). Nunca publique com true.
  emulador: false
};
