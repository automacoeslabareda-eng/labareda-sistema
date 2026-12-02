/* ==========================================================================
   SITIO LABAREDA — app.js
   Interactions: menu, scroll, i18n, gallery, shop filter, cookie banner
   + Supabase data layer (produtos, journal, radio, contato, config)
   ========================================================================== */

(function () {
  'use strict';

  /* ========================================================================
     SUPABASE CONFIG & HELPERS
     ======================================================================== */
  var SUPABASE_URL = 'https://wgvqiguebiqhubhtwfhz.supabase.co';
  var SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndndnFpZ3VlYmlxaHViaHR3Zmh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI5MjE1NTIsImV4cCI6MjA5ODQ5NzU1Mn0.FEALNU6X_sXkJlaXlfLizkzGUI8kD6TbIU88LmAyn7w';

  function supabaseFetch(tabela, query) {
    query = query || '';
    return fetch(SUPABASE_URL + '/rest/v1/' + tabela + query, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
      },
    }).then(function (resp) {
      if (!resp.ok) throw new Error('Supabase fetch error: ' + resp.status);
      return resp.json();
    });
  }

  function supabaseInsert(tabela, data) {
    return fetch(SUPABASE_URL + '/rest/v1/' + tabela, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(data),
    }).then(function (resp) {
      return resp.ok;
    });
  }

  function supabaseInsertReturning(tabela, data) {
    return fetch(SUPABASE_URL + '/rest/v1/' + tabela, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
      },
      body: JSON.stringify(data),
    }).then(function (resp) {
      if (!resp.ok) throw new Error('Supabase insert error: ' + resp.status);
      return resp.json();
    });
  }

  function supabaseUpsert(tabela, data, onConflict) {
    // on_conflict diz ao Supabase em qual coluna resolver duplicados (ex: email).
    // Sem isso, e-mail repetido gera erro 409 (Conflict).
    var url = SUPABASE_URL + '/rest/v1/' + tabela + (onConflict ? '?on_conflict=' + encodeURIComponent(onConflict) : '');
    return fetch(url, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation,resolution=merge-duplicates',
      },
      body: JSON.stringify(data),
    }).then(function (resp) {
      if (!resp.ok) throw new Error('Supabase upsert error: ' + resp.status);
      return resp.json();
    });
  }

  /* ---------- DOM References ---------- */
  var header = document.getElementById('site-header');
  var menuToggle = document.getElementById('menu-toggle');
  var mobileMenu = document.getElementById('mobile-menu');
  var langToggle = document.getElementById('lang-toggle');
  var cookieBanner = document.getElementById('cookie-banner');
  var cookieAccept = document.getElementById('cookie-accept');
  var galleryTrack = document.getElementById('book-gallery-track');
  var galleryDots = document.querySelectorAll('.gallery-dot');
  var shopCatBtns = document.querySelectorAll('.shop-cat-btn');
  var productCards = document.querySelectorAll('.product-card');
  var mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

  /* ---------- State ---------- */
  var currentLang = 'pt';
  var currentSlide = 0;
  var galleryInterval = null;
  var totalSlides = 5;

  /* Supabase data cache */
  var siteConfig = {};
  var loadedProducts = [];
  var loadedJournalPosts = [];
  var loadedPlaylists = [];

  /* ==========================================================================
     TRANSLATIONS
     ========================================================================== */
  var translations = {
    pt: {
      skip: 'Pular para o conteudo',
      nav_about: 'SOBRE',
      nav_book: 'RESERVAR',
      nav_radio: 'R\u00c1DIO',
      nav_shop: 'LOJA',
      nav_journal: 'JOURNAL',
      nav_contact: 'CONTATO',
      hero_location: 'Serra Grande \u00b7 Costa do Cacau \u00b7 Bahia',
      hero_headline: 'N\u00e3o \u00e9 um quarto com vista. \u00c9 uma vida por alguns dias.',
      hero_subheadline: 'Entre a mata e o mar, um lugar onde a ro\u00e7a encontra a arte. Lagoas de \u00e1guas cristalinas, praia logo ali e manh\u00e3s tranquilas, no ritmo da natureza.',
      hero_cta_book: 'Reservar sua estada',
      hero_cta_whatsapp: 'Falar no WhatsApp',
      hero_micro_1: 'Reserva direta',
      hero_micro_2: 'Caf\u00e9 da ro\u00e7a incluso',
      hero_micro_3: 'Poucas unidades',
      experience_label: 'Aqui o dia tem outro ritmo',
      experience_title: 'O que voc\u00ea vai viver',
      pillar_1_title: 'A ro\u00e7a acorda primeiro',
      pillar_1_text: 'Caf\u00e9 da manh\u00e3 colhido a poucos passos da sua rede.',
      pillar_2_title: '\u00c1gua doce e salgada',
      pillar_2_text: 'Lagoas cristalinas e praias selvagens de Serra Grande, Itacar\u00e9 e Mara\u00fa.',
      pillar_3_title: 'Arte que nasce aqui',
      pillar_3_text: 'O Ateli\u00ea Tartaruga revela, tinge e imprime \u00e0 m\u00e3o.',
      pillar_4_title: 'Calor de verdade',
      pillar_4_text: 'Poucas unidades, aten\u00e7\u00e3o que \u00e9 gente, n\u00e3o protocolo.',
      about_label: 'A terra',
      about_title: 'A terra aqui n\u00e3o \u00e9 paisagem. \u00c9 despensa, \u00e9 rem\u00e9dio, \u00e9 come\u00e7o de tudo.',
      about_p1: 'Nossa agrofloresta \u00e9 um organismo vivo no meio da Mata Atl\u00e2ntica. \u00c9 dela que vem a fruta do seu caf\u00e9, o cheiro do nosso creme, a cor que vira arte. Quando voc\u00ea caminha entre o cacau, est\u00e1 caminhando dentro da fonte.',
      about_p2: 'Sem cen\u00e1rio. Sem fachada. S\u00f3 o que se vive.',
      about_detail_label: 'Localiza\u00e7\u00e3o',
      about_detail_value: 'Serra Grande, Uru\u00e7uca, BA',
      book_label: 'Hospedagem',
      book_title: 'Sua data est\u00e1 esperando.',
      book_description: 'Escolha quando quer viver a ro\u00e7a e a arte. Poucas unidades, aten\u00e7\u00e3o de verdade. Os melhores per\u00edodos costumam fechar cedo.',
      book_cta: 'Ver disponibilidade e reservar',
      book_cta_whatsapp: 'Prefere conversar? Chame no WhatsApp',
      booking_modal_title: 'Reservar sua estada',
      booking_modal_subtitle: 'Preencha os dados e entraremos em contato para confirmar.',
      booking_checkin: 'Check-in',
      booking_checkout: 'Check-out',
      booking_guests: 'Hóspedes',
      booking_guest_1: '1 hóspede',
      booking_guest_2: '2 hóspedes',
      booking_guest_3: '3 hóspedes',
      booking_guest_4: '4 hóspedes',
      booking_name: 'Nome',
      booking_phone: 'Telefone / WhatsApp',
      booking_message: 'Mensagem (opcional)',
      booking_submit: 'Solicitar Reserva',
      radio_label: 'R\u00e1dio',
      radio_title: 'Radio Labareda',
      radio_subtitle: 'A trilha sonora da ro\u00e7a. Ou\u00e7a nossas playlists curadas.',
      radio_aviso: 'Ou\u00e7a nossas playlists completas! Acesse o Spotify, salve na sua biblioteca e leve a trilha sonora da Labareda para onde quiser.',
      radio_abrir_spotify: 'Abrir Spotify',
      shop_label: 'Loja',
      shop_title: 'Leve um peda\u00e7o para casa',
      shop_subtitle: 'Produtos artesanais feitos com amor e mat\u00e9ria-prima da regi\u00e3o.',
      shop_cat_all: 'Todos',
      shop_cat_clothing: 'Vestuário',
      shop_cat_chocolates: 'Chocolates',
      shop_cat_cosmetics: 'Cosméticos',
      shop_cat_art: 'Art',
      shop_badge_new: 'Novo',
      shop_view: 'Ver produto',
      journal_label: 'Journal',
      journal_title: 'Journal',
      journal_subtitle: '',
      testimonials_label: 'Depoimentos',
      testimonials_title: 'Quem j\u00e1 viveu, conta',
      testimonial_1_quote: '\u201CChegamos para ficar dois dias e ficamos cinco. O caf\u00e9 da manh\u00e3 com frutas colhidas na hora, o sil\u00eancio da mata, a arte por todo canto. N\u00e3o d\u00e1 vontade de ir embora.\u201D',
      testimonial_1_name: 'Carolina & Pedro',
      testimonial_1_origin: 'S\u00e3o Paulo, SP',
      testimonial_2_quote: '\u201CViemos procurando praias e encontramos um universo. A caminhada na agrofloresta, as estampas feitas \u00e0 m\u00e3o, o calor dos anfitri\u00f5es. Isso \u00e9 a Bahia de verdade.\u201D',
      testimonial_2_name: 'Lukas & Sofia',
      testimonial_2_origin: 'Berlim, Alemanha',
      testimonial_3_quote: '\u201COs cosm\u00e9ticos naturais s\u00e3o incr\u00edveis, comprei tudo. Mas o que levo de verdade \u00e9 a sensa\u00e7\u00e3o de ter vivido num lugar que faz sentido.\u201D',
      testimonial_3_name: 'Marina R.',
      testimonial_3_origin: 'Rio de Janeiro, RJ',
      faq_label: 'D\u00favidas frequentes',
      faq_title: 'Perguntas que a gente sempre ouve',
      faq_q1: 'Como efetuar a reserva?',
      faq_a1: 'Voc\u00ea pode entrar em contato direto pelo WhatsApp ou se preferir tamb\u00e9m temos a op\u00e7\u00e3o via Airbnb.',
      faq_q2: 'O caf\u00e9 da manh\u00e3 est\u00e1 incluso?',
      faq_a2: 'Sim! Nosso delicioso caf\u00e9 da manh\u00e3 est\u00e1 incluso em todas as op\u00e7\u00f5es de hospedagens.',
      faq_q3: 'Qual a dist\u00e2ncia da praia?',
      faq_a3: 'Estamos em uma localiza\u00e7\u00e3o excelente, perto das praias de Serra Grande (12min de carro) e das praias da Engenhoca / Itacar\u00e9zinho (15 a 20min de carro).',
      faq_q4: 'Posso visitar o Ateli\u00ea Tartaruga?',
      faq_a4: 'Com certeza! O est\u00fadio \u00e9 o cora\u00e7\u00e3o criativo do s\u00edtio, com serigrafia, fotografia anal\u00f3gica e arte manual. H\u00f3spedes podem visitar e participar de atividades quando dispon\u00edveis.',
      faq_q5: 'Tem cozinha para os h\u00f3spedes?',
      faq_a5: 'Temos o chal\u00e9 que tem cozinha dentro da casa e uma cozinha compartilhada lind\u00edssima para os h\u00f3spedes usarem.',
      faq_q6: '\u00c9 bom para crian\u00e7as?',
      faq_a6: 'Sim! As crian\u00e7as amam. Natureza, trilhas, frutas no p\u00e9, animais, oficinas de arte.',
      contact_label: 'Contato',
      contact_title: 'Fale conosco',
      contact_description: 'Estamos na Serra Grande, Costa do Cacau, sul da Bahia, aten\u00e7\u00e3o nossa do in\u00edcio ao fim.',
      contact_whatsapp_cta: 'Falar no WhatsApp',
      contact_address_label: 'Endere\u00e7o',
      contact_address_value: 'Rodovia BA-001, KM 39,5<br>Serra Grande, Uru\u00e7uca/BA<br>Brasil',
      contact_social_label: 'Social',
      contact_name_label: 'Nome',
      contact_email_label: 'E-mail',
      contact_message_label: 'Mensagem',
      contact_submit: 'Enviar mensagem',
      contact_success: 'Mensagem enviada com sucesso!',
      contact_error: 'Erro ao enviar. Tente novamente.',
      footer_location: 'Serra Grande, Costa do Cacau, Bahia, Brasil',
      footer_nav_title: 'Navega\u00e7\u00e3o',
      footer_contact_title: 'Contato',
      footer_badge: 'Reserva direta \u00b7 Sem intermedi\u00e1rios',
      footer_rights: 'Todos os direitos reservados.',
      cookie_text: 'Usamos cookies para melhorar sua experi\u00eancia. Ao continuar navegando, voc\u00ea concorda com nossa pol\u00edtica de privacidade.',
      cookie_accept: 'Aceitar',
      cart_title: 'Carrinho',
      cart_empty: 'Seu carrinho est\u00e1 vazio.',
      cart_subtotal: 'Subtotal',
      cart_checkout: 'Finalizar Compra',
      cart_continue: 'Continuar Comprando',
      cart_remove: 'Remover',
      product_qty: 'Quantidade',
      product_add_cart: 'Adicionar ao Carrinho',
      product_added: 'Produto adicionado ao carrinho!',
      product_out_of_stock: 'Produto esgotado',
      product_in_stock: 'Em estoque',
      product_low_stock: 'Restam poucas unidades',
      product_size: 'Tamanho',
      product_size_choose: 'Escolha um tamanho',
      product_size_out: 'Esgotado neste tamanho',
      checkout_step1_title: 'Dados Pessoais',
      checkout_step2_title: 'Endere\u00e7o de Entrega',
      checkout_step3_title: 'Resumo do Pedido',
      checkout_name: 'Nome completo',
      checkout_email: 'E-mail',
      checkout_phone: 'Telefone',
      checkout_optional: '(opcional)',
      checkout_street: 'Rua',
      checkout_number: 'N\u00famero',
      checkout_complement: 'Complemento',
      checkout_neighborhood: 'Bairro',
      checkout_city: 'Cidade',
      checkout_state: 'Estado',
      checkout_shipping: 'Frete',
      checkout_select_state: 'Selecione o estado para calcular o frete.',
      checkout_next: 'Continuar',
      checkout_back: 'Voltar',
      checkout_confirm: 'Confirmar Pedido',
      checkout_success_title: 'Pedido Confirmado!',
      checkout_success_msg: 'Voc\u00ea receber\u00e1 um e-mail com os detalhes do pedido. O pagamento ser\u00e1 processado em breve.',
      checkout_success_close: 'Fechar',
      checkout_subtotal: 'Subtotal',
      checkout_shipping_label: 'Frete',
      checkout_total: 'Total',
      checkout_order_number: 'Pedido #',
      checkout_fill_fields: 'Preencha todos os campos obrigat\u00f3rios.',
      checkout_cpf_hint: '(para a nota fiscal)',
      checkout_cpf_invalid: 'Informe um CPF v\u00e1lido \u2014 ele \u00e9 necess\u00e1rio para emitir a nota fiscal.',
      checkout_select_shipping: 'Selecione uma op\u00e7\u00e3o de frete.',
      checkout_error: 'Erro ao processar pedido. Tente novamente.',
      checkout_sending: 'Processando...',
      checkout_days: 'dias \u00fateis',
      checkout_verify_msg: 'Enviamos um c\u00f3digo de 6 d\u00edgitos para seu e-mail.',
      checkout_verify_label: 'C\u00f3digo de valida\u00e7\u00e3o',
      checkout_verify_btn: 'Validar c\u00f3digo',
      checkout_resend: 'Reenviar c\u00f3digo',
      checkout_sending_code: 'Enviando c\u00f3digo...',
      checkout_code_sent: 'C\u00f3digo enviado! Verifique seu e-mail.',
      checkout_code_invalid: 'C\u00f3digo incorreto. Tente novamente.',
      checkout_code_expired: 'C\u00f3digo expirado. Clique em reenviar.',
      checkout_code_error: 'Erro ao enviar c\u00f3digo. Tente novamente.',
      checkout_validating: 'Validando...',
      checkout_mp_redirect_msg: 'Voc\u00ea ser\u00e1 direcionado ao ambiente seguro do Mercado Pago para concluir o pagamento.',
      checkout_mp_redirect_btn: 'Ir para o pagamento',
      checkout_mp_cancel: 'Cancelar',
      checkout_terms_accept: 'Li e aceito os',
      checkout_terms_link: 'termos e condições de compra',
      checkout_terms_required: 'Para finalizar, leia e aceite os termos e condições de compra.',
      pay_title: 'Como você quer pagar?',
      pay_loading: 'Carregando as formas de pagamento...',
      pay_secure: 'Pagamento processado com segurança pelo Mercado Pago. Os dados do cartão não passam pelo nosso site.',
      pay_error: 'Não foi possível processar o pagamento. Tente novamente.',
      pay_fallback_msg: 'Não conseguimos carregar o pagamento aqui. Conclua no ambiente seguro do Mercado Pago:',
      pix_title: 'Pague com Pix',
      pix_instructions: 'Abra o app do seu banco, escolha pagar com Pix e leia o QR Code — ou use o Pix copia e cola.',
      pix_copy_label: 'Pix copia e cola',
      pix_copy_btn: 'Copiar',
      pix_copied: 'Código Pix copiado!',
      pix_waiting: 'Aguardando o pagamento — a confirmação aparece aqui sozinha.',
      pix_valid_until: 'Válido até',
      pay_other_method: 'Escolher outra forma de pagamento',
      boleto_title: 'Boleto gerado',
      boleto_instructions: 'Pague no app do banco, lotérica ou internet banking. A compensação leva até 3 dias úteis — enviamos a confirmação por e-mail e WhatsApp.',
      boleto_open: 'Abrir boleto',
      boleto_line_label: 'Linha digitável',
      boleto_copied: 'Linha digitável copiada!',
      pay_done_btn: 'Concluir',
      pay_rejected_title: 'Pagamento não aprovado',
      pay_retry: 'Tentar de novo',
      pay_review_title: 'Pagamento em análise',
      pay_approved_msg: 'Pagamento aprovado! Você vai receber a confirmação, os termos de compra e a nota fiscal por e-mail e WhatsApp.',
      /* Rotulos de acessibilidade (aria-label/title) — nao aparecem visualmente
         pra maioria dos visitantes, mas precisam trocar de idioma tambem
         (leitor de tela e tooltips nativos). */
      aria_menu_principal: 'Menu principal',
      aria_abrir_carrinho: 'Abrir carrinho',
      aria_mudar_idioma: 'Mudar idioma',
      aria_abrir_menu: 'Abrir menu',
      title_ir_radio: 'Ir para Radio',
      aria_fechar: 'Fechar',
      aria_menu_navegacao: 'Menu de navegação',
      aria_scroll_down: 'Rolar para baixo',
      aria_sobre_sitio: 'Sobre o Sítio Labareda',
      aria_escolher_foto: 'Escolher foto',
      aria_categorias_produtos: 'Categorias de produtos',
      aria_inicio: 'Sítio Labareda - Início',
      aria_links_footer: 'Links do footer',
      aria_aviso_cookies: 'Aviso de cookies',
      aria_post_journal: 'Post do Journal',
      aria_falar_whatsapp: 'Falar no WhatsApp',
      aria_carrinho_compras: 'Carrinho de compras',
      aria_fechar_carrinho: 'Fechar carrinho',
      aria_detalhe_produto: 'Detalhe do produto',
      aria_diminuir_qtd: 'Diminuir quantidade',
      aria_aumentar_qtd: 'Aumentar quantidade',
      aria_finalizar_compra: 'Finalizar compra',
    },
    en: {
      skip: 'Skip to content',
      nav_about: 'ABOUT',
      nav_book: 'BOOK',
      nav_radio: 'RADIO',
      nav_shop: 'SHOP',
      nav_journal: 'JOURNAL',
      nav_contact: 'CONTACT',
      hero_location: 'Serra Grande \u00b7 Cocoa Coast \u00b7 Bahia',
      hero_headline: 'It\u2019s not a room with a view. It\u2019s a life for a few days.',
      hero_subheadline: 'Between the forest and the sea, a place where the farm meets art. Crystal clear lagoons, beach just around the bend and quiet mornings, in nature\u2019s rhythm.',
      hero_cta_book: 'Book your stay',
      hero_cta_whatsapp: 'Chat on WhatsApp',
      hero_micro_1: 'Direct booking',
      hero_micro_2: 'Farm breakfast included',
      hero_micro_3: 'Limited units',
      experience_label: 'The day has a different rhythm here',
      experience_title: 'What you\u2019ll live',
      pillar_1_title: 'The farm wakes up first',
      pillar_1_text: 'Breakfast harvested just a few steps from your hammock.',
      pillar_2_title: 'Fresh water and salt water',
      pillar_2_text: 'Crystal lagoons and wild beaches of Serra Grande, Itacar\u00e9 and Mara\u00fa.',
      pillar_3_title: 'Art born right here',
      pillar_3_text: 'Ateli\u00ea Tartaruga reveals, dyes and prints by hand.',
      pillar_4_title: 'Real warmth',
      pillar_4_text: 'Few units, attention that is human, not protocol.',
      about_label: 'The land',
      about_title: 'The land here isn\u2019t scenery. It\u2019s pantry, medicine, the beginning of everything.',
      about_p1: 'Our agroforest is a living organism in the heart of the Atlantic Forest. It\u2019s where the fruit in your coffee comes from, the scent of our cream, the color that becomes art. When you walk among the cacao, you\u2019re walking inside the source.',
      about_p2: 'No set. No facade. Just what is lived.',
      about_detail_label: 'Location',
      about_detail_value: 'Serra Grande, Uru\u00e7uca, BA',
      book_label: 'Accommodation',
      book_title: 'Your date is waiting.',
      book_description: 'Choose when you want to live the farm and the art. Few units, real attention. The best periods tend to close early.',
      book_cta: 'See availability and book',
      book_cta_whatsapp: 'Prefer to talk? Chat on WhatsApp',
      booking_modal_title: 'Book your stay',
      booking_modal_subtitle: 'Fill in your details and we’ll get in touch to confirm.',
      booking_checkin: 'Check-in',
      booking_checkout: 'Check-out',
      booking_guests: 'Guests',
      booking_guest_1: '1 guest',
      booking_guest_2: '2 guests',
      booking_guest_3: '3 guests',
      booking_guest_4: '4 guests',
      booking_name: 'Name',
      booking_phone: 'Phone / WhatsApp',
      booking_message: 'Message (optional)',
      booking_submit: 'Request Booking',
      radio_label: 'Radio',
      radio_title: 'Radio Labareda',
      radio_subtitle: 'The soundtrack of the countryside. Listen to our curated playlists.',
      radio_aviso: 'Listen to our full playlists! Open Spotify, save to your library and take the Labareda soundtrack wherever you go.',
      radio_abrir_spotify: 'Open Spotify',
      shop_label: 'Shop',
      shop_title: 'Take a piece home',
      shop_subtitle: 'Handcrafted products made with love and local ingredients.',
      shop_cat_all: 'All',
      shop_cat_clothing: 'Clothing',
      shop_cat_chocolates: 'Chocolates',
      shop_cat_cosmetics: 'Cosmetics',
      shop_cat_art: 'Art',
      shop_badge_new: 'New',
      shop_view: 'View product',
      journal_label: 'Journal',
      journal_title: 'Journal',
      journal_subtitle: '',
      testimonials_label: 'Testimonials',
      testimonials_title: 'Those who lived it, tell it',
      testimonial_1_quote: '\u201CWe came for two days and stayed five. Breakfast with fruit picked on the spot, the silence of the forest, art everywhere. You just don\u2019t want to leave.\u201D',
      testimonial_1_name: 'Carolina & Pedro',
      testimonial_1_origin: 'S\u00e3o Paulo, Brazil',
      testimonial_2_quote: '\u201CWe came looking for beaches and found a universe. The agroforest walk, the handmade prints, the warmth of the hosts. This is the real Bahia.\u201D',
      testimonial_2_name: 'Lukas & Sofia',
      testimonial_2_origin: 'Berlin, Germany',
      testimonial_3_quote: '\u201CThe natural cosmetics are incredible, I bought everything. But what I really take away is the feeling of having lived in a place that makes sense.\u201D',
      testimonial_3_name: 'Marina R.',
      testimonial_3_origin: 'Rio de Janeiro, Brazil',
      faq_label: 'FAQ',
      faq_title: 'Questions we always hear',
      faq_q1: 'How do I make a reservation?',
      faq_a1: 'Booking is direct, no middlemen. You can use our online system or chat directly on WhatsApp. We respond quickly with real attention.',
      faq_q2: 'Is breakfast included?',
      faq_a2: 'Yes. Farm breakfast with fruit picked steps from your hammock, homemade bread, fresh juices and the best of cacao. Everything fresh, everything from the land.',
      faq_q3: 'How far is the beach?',
      faq_a3: 'We\u2019re in Serra Grande, minutes from wild beaches and crystal lagoons. Itacar\u00e9 and Mara\u00fa are also nearby for day trips.',
      faq_q4: 'Can I visit Ateli\u00ea Tartaruga?',
      faq_a4: 'Absolutely. The studio is the creative heart of the farm, with screen printing, analog photography and handmade art. Guests can visit and join activities when available.',
      faq_q5: 'Is there a kitchen for guests?',
      faq_a5: 'We have the chalet with its own kitchen, plus a beautiful shared kitchen guests can use.',
      faq_q6: 'Is it good for children?',
      faq_a6: 'Children love it. Animals, trails, fruit from the tree, art workshops. An educational and sensory experience they never forget.',
      contact_label: 'Contact',
      contact_title: 'Get in touch',
      contact_description: 'We\u2019re in Serra Grande, Cocoa Coast, southern Bahia, with our attention from start to finish.',
      contact_whatsapp_cta: 'Chat on WhatsApp',
      contact_address_label: 'Address',
      contact_address_value: 'Highway BA-001, KM 39.5<br>Serra Grande, Uru\u00e7uca/BA<br>Brazil',
      contact_social_label: 'Social',
      contact_name_label: 'Name',
      contact_email_label: 'Email',
      contact_message_label: 'Message',
      contact_submit: 'Send message',
      contact_success: 'Message sent successfully!',
      contact_error: 'Error sending. Please try again.',
      footer_location: 'Serra Grande, Cocoa Coast, Bahia, Brazil',
      footer_nav_title: 'Navigation',
      footer_contact_title: 'Contact',
      footer_badge: 'Direct booking \u00b7 No middlemen',
      footer_rights: 'All rights reserved.',
      cookie_text: 'We use cookies to improve your experience. By continuing to browse, you agree to our privacy policy.',
      cookie_accept: 'Accept',
      cart_title: 'Cart',
      cart_empty: 'Your cart is empty.',
      cart_subtotal: 'Subtotal',
      cart_checkout: 'Checkout',
      cart_continue: 'Continue Shopping',
      cart_remove: 'Remove',
      product_qty: 'Quantity',
      product_add_cart: 'Add to Cart',
      product_added: 'Product added to cart!',
      product_out_of_stock: 'Out of stock',
      product_in_stock: 'In stock',
      product_low_stock: 'Few units left',
      product_size: 'Size',
      product_size_choose: 'Choose a size',
      product_size_out: 'Out of stock in this size',
      checkout_step1_title: 'Personal Info',
      checkout_step2_title: 'Shipping Address',
      checkout_step3_title: 'Order Summary',
      checkout_name: 'Full name',
      checkout_email: 'Email',
      checkout_phone: 'Phone',
      checkout_optional: '(optional)',
      checkout_street: 'Street',
      checkout_number: 'Number',
      checkout_complement: 'Complement',
      checkout_neighborhood: 'Neighborhood',
      checkout_city: 'City',
      checkout_state: 'State',
      checkout_shipping: 'Shipping',
      checkout_select_state: 'Select state to calculate shipping.',
      checkout_next: 'Continue',
      checkout_back: 'Back',
      checkout_confirm: 'Confirm Order',
      checkout_success_title: 'Order Confirmed!',
      checkout_success_msg: 'You will receive an email with the order details. Payment will be processed soon.',
      checkout_success_close: 'Close',
      checkout_subtotal: 'Subtotal',
      checkout_shipping_label: 'Shipping',
      checkout_total: 'Total',
      checkout_order_number: 'Order #',
      checkout_fill_fields: 'Please fill all required fields.',
      checkout_cpf_hint: '(for the invoice)',
      checkout_cpf_invalid: 'Please enter a valid CPF \u2014 it is required to issue the invoice (nota fiscal).',
      checkout_select_shipping: 'Please select a shipping option.',
      checkout_error: 'Error processing order. Please try again.',
      checkout_sending: 'Processing...',
      checkout_days: 'business days',
      checkout_verify_msg: 'We sent a 6-digit code to your email.',
      checkout_verify_label: 'Validation code',
      checkout_verify_btn: 'Validate code',
      checkout_resend: 'Resend code',
      checkout_sending_code: 'Sending code...',
      checkout_code_sent: 'Code sent! Check your email.',
      checkout_code_invalid: 'Incorrect code. Please try again.',
      checkout_code_expired: 'Code expired. Click resend.',
      checkout_code_error: 'Error sending code. Please try again.',
      checkout_validating: 'Validating...',
      checkout_mp_redirect_msg: 'You will be redirected to Mercado Pago\u2019s secure environment to complete the payment.',
      checkout_mp_redirect_btn: 'Go to payment',
      checkout_mp_cancel: 'Cancel',
      checkout_terms_accept: 'I have read and accept the',
      checkout_terms_link: 'terms and conditions of purchase',
      checkout_terms_required: 'To finish, please read and accept the terms and conditions of purchase.',
      pay_title: 'How would you like to pay?',
      pay_loading: 'Loading payment options...',
      pay_secure: 'Payment securely processed by Mercado Pago. Card details never pass through our site.',
      pay_error: 'We could not process the payment. Please try again.',
      pay_fallback_msg: 'We could not load the payment here. Complete it in Mercado Pago’s secure environment:',
      pix_title: 'Pay with Pix',
      pix_instructions: 'Open your bank app, choose Pix and scan the QR code — or use Pix copy and paste.',
      pix_copy_label: 'Pix copy and paste',
      pix_copy_btn: 'Copy',
      pix_copied: 'Pix code copied!',
      pix_waiting: 'Waiting for payment — confirmation will show up here automatically.',
      pix_valid_until: 'Valid until',
      pay_other_method: 'Choose another payment method',
      boleto_title: 'Boleto generated',
      boleto_instructions: 'Pay it in your bank app or at a lottery outlet. It takes up to 3 business days to clear — we will confirm by email and WhatsApp.',
      boleto_open: 'Open boleto',
      boleto_line_label: 'Barcode number',
      boleto_copied: 'Barcode number copied!',
      pay_done_btn: 'Done',
      pay_rejected_title: 'Payment not approved',
      pay_retry: 'Try again',
      pay_review_title: 'Payment under review',
      pay_approved_msg: 'Payment approved! You will receive the confirmation, the terms of purchase and the invoice by email and WhatsApp.',
      aria_menu_principal: 'Main menu',
      aria_abrir_carrinho: 'Open cart',
      aria_mudar_idioma: 'Change language',
      aria_abrir_menu: 'Open menu',
      title_ir_radio: 'Go to Radio',
      aria_fechar: 'Close',
      aria_menu_navegacao: 'Navigation menu',
      aria_scroll_down: 'Scroll down',
      aria_sobre_sitio: 'About Sítio Labareda',
      aria_escolher_foto: 'Choose photo',
      aria_categorias_produtos: 'Product categories',
      aria_inicio: 'Sítio Labareda - Home',
      aria_links_footer: 'Footer links',
      aria_aviso_cookies: 'Cookie notice',
      aria_post_journal: 'Journal post',
      aria_falar_whatsapp: 'Chat on WhatsApp',
      aria_carrinho_compras: 'Shopping cart',
      aria_fechar_carrinho: 'Close cart',
      aria_detalhe_produto: 'Product detail',
      aria_diminuir_qtd: 'Decrease quantity',
      aria_aumentar_qtd: 'Increase quantity',
      aria_finalizar_compra: 'Checkout',
    },
  };

  /* Placeholder translations for form inputs */
  var placeholders = {
    pt: {
      contact_name_placeholder: 'Seu nome',
      contact_email_placeholder: 'seu@email.com',
      contact_message_placeholder: 'Sua mensagem...',
      booking_name_placeholder: 'Seu nome completo',
      booking_message_placeholder: 'Algum pedido especial?',
    },
    en: {
      contact_name_placeholder: 'Your name',
      contact_email_placeholder: 'your@email.com',
      contact_message_placeholder: 'Your message...',
      booking_name_placeholder: 'Your full name',
      booking_message_placeholder: 'Any special requests?',
    },
  };

  /* ==========================================================================
     1. HEADER SCROLL EFFECT
     ========================================================================== */
  function handleHeaderScroll() {
    if (window.scrollY > 80) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  }

  /* ==========================================================================
     2. MOBILE MENU
     ========================================================================== */
  function toggleMobileMenu() {
    var isOpen = mobileMenu.classList.contains('open');

    if (isOpen) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  }

  function openMobileMenu() {
    mobileMenu.classList.add('open');
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', 'Fechar menu');
    document.body.style.overflow = 'hidden';
  }

  function closeMobileMenu() {
    mobileMenu.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Abrir menu');
    document.body.style.overflow = '';
  }

  /* Close menu on nav link click */
  mobileNavLinks.forEach(function (link) {
    link.addEventListener('click', closeMobileMenu);
  });

  /* Close menu on Escape key */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) {
      closeMobileMenu();
      menuToggle.focus();
    }
  });

  /* ==========================================================================
     3. LANGUAGE TOGGLE
     ========================================================================== */
  function switchLanguage(lang) {
    currentLang = lang;
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';

    /* Update toggle UI */
    langToggle.querySelectorAll('.lang-option').forEach(function (opt) {
      opt.classList.toggle('active', opt.dataset.lang === lang);
    });

    /* Translate text elements */
    var dict = translations[lang];
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) {
        el.innerHTML = dict[key];
      }
    });

    /* Translate placeholders */
    var ph = placeholders[lang];
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      if (ph[key] !== undefined) {
        el.placeholder = ph[key];
      }
    });

    /* Translate accessibility labels (aria-label / title) — nao aparecem
       visualmente pra maioria, mas leitor de tela e tooltip nativo usam */
    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria-label');
      if (dict[key] !== undefined) {
        el.setAttribute('aria-label', dict[key]);
      }
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-title');
      if (dict[key] !== undefined) {
        el.setAttribute('title', dict[key]);
      }
    });

    /* Re-render dynamic content with new language */
    if (loadedProducts.length > 0) renderProducts(loadedProducts);
    if (loadedJournalPosts.length > 0) renderJournal(loadedJournalPosts);
    if (loadedPlaylists.length > 0) renderRadio(loadedPlaylists);
  }

  langToggle.addEventListener('click', function (e) {
    var opt = e.target.closest('.lang-option');
    if (opt && opt.dataset.lang) {
      switchLanguage(opt.dataset.lang);
    }
  });

  /* ==========================================================================
     4. SCROLL REVEAL (IntersectionObserver)
     ========================================================================== */
  function initScrollReveal() {
    var reveals = document.querySelectorAll('.reveal');

    if (!('IntersectionObserver' in window)) {
      /* Fallback: show everything */
      reveals.forEach(function (el) { el.classList.add('revealed'); });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    reveals.forEach(function (el) { observer.observe(el); });
  }

  /* Re-init scroll reveal for dynamically added elements */
  function refreshScrollReveal() {
    var unrevealed = document.querySelectorAll('.reveal:not(.revealed)');
    if (!('IntersectionObserver' in window)) {
      unrevealed.forEach(function (el) { el.classList.add('revealed'); });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    unrevealed.forEach(function (el) { observer.observe(el); });
  }

  /* ==========================================================================
     5. BOOK GALLERY SLIDESHOW
     ========================================================================== */
  function goToSlide(index) {
    currentSlide = index;
    if (galleryTrack) {
      galleryTrack.style.transform = 'translateX(-' + (index * 100) + '%)';
    }

    galleryDots.forEach(function (dot, i) {
      dot.classList.toggle('active', i === index);
      dot.setAttribute('aria-selected', i === index ? 'true' : 'false');
    });
  }

  function nextSlide() {
    goToSlide((currentSlide + 1) % totalSlides);
  }

  function startGalleryAutoplay() {
    galleryInterval = setInterval(nextSlide, 4000);
  }

  function stopGalleryAutoplay() {
    clearInterval(galleryInterval);
  }

  galleryDots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      stopGalleryAutoplay();
      goToSlide(parseInt(this.dataset.slide, 10));
      startGalleryAutoplay();
    });
  });

  /* Touch/swipe support for gallery */
  (function () {
    var startX = 0;
    var isDragging = false;

    if (!galleryTrack) return;

    galleryTrack.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX;
      isDragging = true;
      stopGalleryAutoplay();
    }, { passive: true });

    galleryTrack.addEventListener('touchend', function (e) {
      if (!isDragging) return;
      isDragging = false;
      var diff = startX - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 50) {
        if (diff > 0) {
          goToSlide(Math.min(currentSlide + 1, totalSlides - 1));
        } else {
          goToSlide(Math.max(currentSlide - 1, 0));
        }
      }
      startGalleryAutoplay();
    }, { passive: true });
  })();

  /* ==========================================================================
     6. SHOP — DYNAMIC (Supabase)
     ========================================================================== */

  function getProductHue(categorySlug) {
    var hueMap = {
      'vestuario': 15,
      'artes': 40,
      'art': 40,
      'cosmeticos': 130,
      'cosmetico': 130,
      'chocolates': 20,
    };
    return hueMap[categorySlug] || 15;
  }

  /* Troca imagem quebrada de produto por um placeholder colorido (evita ícone de imagem quebrada) */
  window.__prodImgError = function (img) {
    var hue = img.getAttribute('data-hue') || '15';
    var ph = document.createElement('div');
    ph.className = 'product-image-placeholder';
    ph.style.setProperty('--product-hue', hue);
    if (img.parentNode) img.parentNode.replaceChild(ph, img);
  };

  function renderProducts(produtos) {
    var shopGrid = document.getElementById('shop-grid');
    var catContainer = document.querySelector('.shop-categories');
    if (!shopGrid) return;

    /* Build category buttons from real data */
    var categories = [];
    var categoryMap = {};
    produtos.forEach(function (p) {
      if (p.categorias && p.categorias.slug && !categoryMap[p.categorias.slug]) {
        categoryMap[p.categorias.slug] = {
          slug: p.categorias.slug,
          nome_pt: p.categorias.nome_pt,
          nome_en: p.categorias.nome_en,
          icone: p.categorias.icone || '',
        };
        categories.push(categoryMap[p.categorias.slug]);
      }
    });

    if (catContainer && categories.length > 0) {
      var allLabel = currentLang === 'pt' ? 'Todos' : 'All';
      var catHTML = '<button class="shop-cat-btn active" role="tab" aria-selected="true" data-category="all">' + allLabel + '</button>';
      categories.forEach(function (cat) {
        var label = currentLang === 'pt' ? cat.nome_pt : cat.nome_en;
        catHTML += '<button class="shop-cat-btn" role="tab" aria-selected="false" data-category="' + cat.slug + '">'
          + (cat.icone ? cat.icone + ' ' : '') + label + '</button>';
      });
      catContainer.innerHTML = catHTML;

      /* Re-bind category filter */
      var newBtns = catContainer.querySelectorAll('.shop-cat-btn');
      newBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cat = this.dataset.category;
          newBtns.forEach(function (b) {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
          });
          this.classList.add('active');
          this.setAttribute('aria-selected', 'true');

          var cards = shopGrid.querySelectorAll('.product-card');
          cards.forEach(function (card) {
            if (cat === 'all' || card.dataset.category === cat) {
              card.classList.remove('hidden');
            } else {
              card.classList.add('hidden');
            }
          });
        });
      });
    }

    /* Build product cards */
    var gridHTML = '';
    var delays = ['', ' reveal--delay-1', ' reveal--delay-2', ' reveal--delay-3'];
    produtos.forEach(function (p, idx) {
      var catSlug = p.categorias ? p.categorias.slug : 'geral';
      var catName = p.categorias
        ? (currentLang === 'pt' ? p.categorias.nome_pt : p.categorias.nome_en)
        : '';
      var productName = currentLang === 'pt' ? (p.nome_pt || p.nome) : (p.nome_en || p.nome_pt || p.nome);
      var price = p.preco
        ? 'R$ ' + parseFloat(p.preco).toFixed(2).replace('.', ',')
        : '';
      var hue = getProductHue(catSlug);
      var delayClass = delays[idx % 4];
      var viewLabel = currentLang === 'pt' ? 'Ver produto' : 'View product';

      var imageHTML;
      var firstImage = (p.imagens && p.imagens.length > 0) ? p.imagens[0] : p.imagem_url;
      if (firstImage) {
        /* onerror: se a URL da imagem estiver quebrada, troca por um placeholder colorido */
        imageHTML = '<img src="' + firstImage + '" alt="' + productName + '" class="product-img" loading="lazy"'
          + ' data-hue="' + hue + '" onerror="window.__prodImgError && window.__prodImgError(this)">';
      } else {
        imageHTML = '<div class="product-image-placeholder" style="--product-hue: ' + hue + ';"></div>';
      }

      var promoPrice = '';
      if (p.preco_promocional && parseFloat(p.preco_promocional) > 0 && parseFloat(p.preco_promocional) < parseFloat(p.preco)) {
        promoPrice = 'R$ ' + parseFloat(p.preco_promocional).toFixed(2).replace('.', ',');
      }

      var priceDisplay = promoPrice
        ? '<span class="product-price-promo">' + promoPrice + '</span> <span class="product-price-original">' + price + '</span>'
        : price;

      var esgotado = p.estoque != null && p.estoque <= 0;
      var esgotadoLabel = currentLang === 'pt' ? 'Esgotado' : 'Sold out';
      var esgotadoBadge = esgotado ? '<span class="product-badge-esgotado">' + esgotadoLabel + '</span>' : '';

      gridHTML += '<article class="product-card product-card--clickable reveal' + delayClass + (esgotado ? ' product-card--esgotado' : '') + '" data-category="' + catSlug + '" data-product-idx="' + idx + '" role="button" tabindex="0" aria-label="' + productName + '">'
        + '<div class="product-image">'
        + imageHTML
        + esgotadoBadge
        + '</div>'
        + '<div class="product-info">'
        + '<span class="product-category">' + catName + '</span>'
        + '<h3 class="product-name">' + productName + '</h3>'
        + (price ? '<p class="product-price">' + priceDisplay + '</p>' : '')
        + '<span class="product-link">' + viewLabel + '</span>'
        + '</div>'
        + '</article>';
    });

    shopGrid.innerHTML = gridHTML;

    /* Add click handlers to product cards */
    shopGrid.querySelectorAll('.product-card--clickable').forEach(function (card) {
      function openProduct() {
        var idx = parseInt(card.dataset.productIdx, 10);
        if (!isNaN(idx)) openProductModal(loadedProducts[idx]);
      }
      card.addEventListener('click', openProduct);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProduct();
        }
      });
    });

    refreshScrollReveal();
  }

  function loadProducts() {
    supabaseFetch('produtos', '?ativo=eq.true&select=*,categorias(nome_pt,nome_en,slug,icone)&order=destaque.desc,created_at.desc')
      .then(function (data) {
        if (data && data.length > 0) {
          loadedProducts = data;
          renderProducts(data);
        }
      })
      .catch(function (err) {
        console.warn('Failed to load products from Supabase:', err.message);
        /* Keep static fallback */
      });
  }

  /* ==========================================================================
     6b. SHOP CATEGORY FILTER (static fallback)
     ========================================================================== */
  shopCatBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = this.dataset.category;

      /* Update active button */
      shopCatBtns.forEach(function (b) {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      this.classList.add('active');
      this.setAttribute('aria-selected', 'true');

      /* Filter products */
      productCards.forEach(function (card) {
        if (cat === 'all' || card.dataset.category === cat) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    });
  });

  /* ==========================================================================
     7. JOURNAL — DYNAMIC (Supabase)
     ========================================================================== */

  function formatDate(dateStr) {
    if (!dateStr) return '';
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;

    var months_pt = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    var months_en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var months = currentLang === 'pt' ? months_pt : months_en;

    var day = d.getDate().toString().padStart(2, '0');
    var month = months[d.getMonth()];
    var year = d.getFullYear();
    return day + ' ' + month + ' ' + year;
  }

  function renderJournal(posts) {
    var journalGrid = document.querySelector('.journal-grid');
    if (!journalGrid) return;

    var gridHTML = '';
    var delays = ['', ' reveal--delay-1', ' reveal--delay-2', ' reveal--delay-3'];
    var hues = [28, 15, 200, 130];

    posts.forEach(function (post, idx) {
      var title = currentLang === 'pt' ? (post.titulo_pt || post.titulo) : (post.titulo_en || post.titulo_pt || post.titulo);
      var excerpt = currentLang === 'pt' ? (post.resumo_pt || post.resumo) : (post.resumo_en || post.resumo_pt || post.resumo);
      var delayClass = delays[idx % 4];
      var slug = post.slug || post.id;
      var destino = '/journal.html?slug=' + encodeURIComponent(slug);

      var imageHTML;
      if (post.imagem_capa) {
        imageHTML = '<img src="' + post.imagem_capa + '" alt="' + title + '" class="j-img" loading="lazy"'
          + ' data-hue="' + hues[idx % hues.length] + '" onerror="window.__journalImgError && window.__journalImgError(this)">';
      } else {
        imageHTML = '<div class="j-ph" style="--j-hue: ' + hues[idx % hues.length] + ';"></div>';
      }

      gridHTML += '<article class="j-card reveal' + delayClass + '" onclick="location.href=\'' + destino + '\'">'
        + '<div class="j-frame"><div class="j-frame-inner">' + imageHTML + '</div></div>'
        + '<h3 class="j-title">' + title + '</h3>'
        + (excerpt ? '<p class="j-desc">' + excerpt + '</p>' : '')
        + '<button class="j-plus" aria-label="Abrir journal" onclick="event.stopPropagation();location.href=\'' + destino + '\'">+</button>'
        + '</article>';
    });

    journalGrid.innerHTML = gridHTML;
    refreshScrollReveal();
  }

  /* imagem de capa quebrada -> placeholder colorido */
  window.__journalImgError = function (img) {
    var hue = img.getAttribute('data-hue') || '28';
    var ph = document.createElement('div');
    ph.className = 'j-ph';
    ph.style.setProperty('--j-hue', hue);
    if (img.parentNode) img.parentNode.replaceChild(ph, img);
  };

  function loadJournal() {
    /* Só os posts favoritados (destaque=true) vão para o site */
    supabaseFetch('journal_posts', '?publicado=eq.true&destaque=eq.true&select=*&order=published_at.desc')
      .then(function (data) {
        loadedJournalPosts = data || [];
        if (loadedJournalPosts.length > 0) {
          renderJournal(loadedJournalPosts);
        } else {
          /* nenhum post favoritado -> esconde a seção inteira */
          var grid = document.querySelector('.journal-grid');
          if (grid) grid.innerHTML = '';
          var sec = document.getElementById('journal');
          if (sec) sec.style.display = 'none';
        }
      })
      .catch(function (err) {
        console.warn('Failed to load journal from Supabase:', err.message);
      });
  }

  /* ==========================================================================
     8. RADIO — DYNAMIC (Supabase)
     ========================================================================== */

  function renderRadio(playlists) {
    var radioGrid = document.querySelector('.radio-grid');
    if (!radioGrid) return;

    /* Somente os embeds Spotify (sem disco, nome, descricao ou botoes).
       Reproducao apenas quando o visitante clica play no proprio embed. */
    var gridHTML = '';

    playlists.forEach(function (pl, idx) {
      var embedSrc = pl.spotify_embed_url || pl.spotify_url || '';
      if (!embedSrc || embedSrc.indexOf('https://open.spotify.com/') !== 0) return;
      if (embedSrc.indexOf('/embed/') === -1) {
        embedSrc = embedSrc.replace('open.spotify.com/', 'open.spotify.com/embed/');
      }
      if (embedSrc.indexOf('?') === -1) {
        embedSrc += '?utm_source=generator&theme=0';
      }
      embedSrc = embedSrc.replace(/"/g, '&quot;');

      gridHTML += '<div class="radio-embed">'
        + '<iframe title="Radio Labareda - playlist ' + (idx + 1) + '" style="border-radius:12px" '
        + 'src="' + embedSrc + '" '
        + 'width="100%" height="352" frameBorder="0" '
        + 'allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" '
        + 'loading="lazy"></iframe>'
        + '</div>';
    });

    /* Se o banco nao trouxer nenhum embed valido, mantem o fallback estatico */
    if (gridHTML) radioGrid.innerHTML = gridHTML;
  }

  function loadRadio() {
    supabaseFetch('playlists', '?ativo=eq.true&select=*&order=ordem.asc')
      .then(function (data) {
        if (data && data.length > 0) {
          loadedPlaylists = data;
          renderRadio(data);
        }
      })
      .catch(function (err) {
        console.warn('Failed to load playlists from Supabase:', err.message);
      });
  }

  /* ==========================================================================
     9. SITE CONFIG (Supabase)
     ========================================================================== */

  function loadSiteConfig() {
    supabaseFetch('site_config', '?select=chave,valor')
      .then(function (data) {
        if (!data || data.length === 0) return;

        data.forEach(function (row) {
          siteConfig[row.chave] = row.valor;
        });

        /* Apply airbnb_url to BOOK NOW button */
        if (siteConfig.airbnb_url) {
          var bookBtn = document.querySelector('.section--book .btn--primary');
          if (bookBtn) {
            bookBtn.href = siteConfig.airbnb_url;
          }
        }

        /* Apply instagram_url */
        if (siteConfig.instagram_url) {
          var igLinks = document.querySelectorAll('.contact-social, .footer-social');
          igLinks.forEach(function (link) {
            link.href = siteConfig.instagram_url;
          });
        }

        /* Apply about_video_url — embed video from Supabase Storage */
        if (siteConfig.about_video_url) {
          var videoContainer = document.getElementById('about-video-container');
          var fallbackImg = document.getElementById('about-fallback-img');
          if (videoContainer && fallbackImg) {
            var videoUrl = siteConfig.about_video_url;
            var isYouTube = videoUrl.indexOf('youtube.com') !== -1 || videoUrl.indexOf('youtu.be') !== -1;
            var isVimeo = videoUrl.indexOf('vimeo.com') !== -1;

            if (isYouTube || isVimeo) {
              /* External embed (YouTube/Vimeo) */
              var embedUrl = videoUrl;
              if (isYouTube) {
                var ytId = videoUrl.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
                if (ytId) embedUrl = 'https://www.youtube.com/embed/' + ytId[1] + '?rel=0&modestbranding=1';
              } else if (isVimeo) {
                var vimeoId = videoUrl.match(/vimeo\.com\/(\d+)/);
                if (vimeoId) embedUrl = 'https://player.vimeo.com/video/' + vimeoId[1];
              }
              var iframe = document.createElement('iframe');
              iframe.src = embedUrl;
              iframe.className = 'about-video__iframe';
              iframe.setAttribute('allowfullscreen', '');
              iframe.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
              iframe.setAttribute('loading', 'lazy');
              iframe.title = 'Video institucional Sitio Labareda';
              fallbackImg.style.display = 'none';
              videoContainer.insertBefore(iframe, fallbackImg);
            } else {
              /* Direct video file (Supabase Storage / S3) */
              var video = document.createElement('video');
              video.className = 'about-video__player';
              video.controls = true;
              video.playsInline = true;
              video.preload = 'metadata';
              video.poster = fallbackImg.src;
              var source = document.createElement('source');
              source.src = videoUrl;
              source.type = videoUrl.indexOf('.webm') !== -1 ? 'video/webm' : 'video/mp4';
              video.appendChild(source);
              fallbackImg.style.display = 'none';
              videoContainer.insertBefore(video, fallbackImg);
            }
          }
        }
      })
      .catch(function (err) {
        console.warn('Failed to load site config:', err.message);
      });
  }

  /* ==========================================================================
     9b. SITE SECTIONS — Dynamic content from site_secoes
     ========================================================================== */

  function loadSiteSections() {
    supabaseFetch('site_secoes', '?visivel=eq.true&select=*&order=ordem.asc')
      .then(function (secoes) {
        if (!secoes || secoes.length === 0) return;

        var lang = currentLang || 'pt';
        var secMap = {};
        secoes.forEach(function (s) { secMap[s.slug] = s; });

        /* --- HERO --- */
        if (secMap.hero) {
          var h = secMap.hero;
          /* Hero background image from DB */
          if (h.imagem_fundo) {
            var heroBg = document.querySelector('.hero-bg');
            if (heroBg) heroBg.style.backgroundImage = "url('" + h.imagem_fundo + "')";
          }
        }

        /* --- EXPERIENCE (tagline + microbar) — uses slug 'experience' or fallback 'about' --- */
        var exp = secMap.experience || secMap.about;
        if (exp) {
          var tagline = document.querySelector('.p2-tagline-texto');
          if (tagline) {
            var txt = lang === 'en' ? exp.conteudo_en : exp.conteudo_pt;
            if (txt) tagline.innerHTML = txt.replace(/\n/g, '<br>');
          }
        }

        /* --- MANIFESTO --- */
        if (secMap.manifesto) {
          var man = secMap.manifesto;
          var manTitulo = document.querySelector('.p2-manifesto-titulo');
          var manTexto = document.querySelector('.p2-manifesto-texto p:first-of-type');
          var manFecho = document.querySelector('.p2-manifesto-fecho');
          if (manTitulo) manTitulo.textContent = lang === 'en' ? man.titulo_en : man.titulo_pt;
          if (man.conteudo_pt || man.conteudo_en) {
            var conteudo = lang === 'en' ? man.conteudo_en : man.conteudo_pt;
            if (conteudo) {
              var partes = conteudo.split('\n\n');
              if (manTexto && partes[0]) manTexto.textContent = partes[0];
              if (manFecho && partes[1]) manFecho.textContent = partes[1];
            }
          }
        }

        /* --- BOOK (Reservas) --- */
        if (secMap.book) {
          var bk = secMap.book;
          var frase = document.querySelector('.p3-frase');
          var btnReservar = document.getElementById('btn-reservar-airbnb');
          if (frase) {
            var txt = lang === 'en' ? bk.conteudo_en : bk.conteudo_pt;
            if (txt) frase.innerHTML = txt.replace(/\n/g, '<br>');
          }
          if (btnReservar) {
            if (bk.botao_url) btnReservar.href = bk.botao_url;
            var btnTxt = lang === 'en' ? bk.botao_texto_en : bk.botao_texto_pt;
            if (btnTxt) btnReservar.textContent = btnTxt;
          }
        }

        /* --- RADIO --- */
        if (secMap.radio) {
          var rd = secMap.radio;
          var radioTitle = document.getElementById('radio-title');
          var radioSub = document.querySelector('.section--radio .section-subtitle');
          if (radioTitle) radioTitle.textContent = lang === 'en' ? rd.titulo_en : rd.titulo_pt;
          if (radioSub) radioSub.textContent = lang === 'en' ? rd.subtitulo_en : rd.subtitulo_pt;
        }

        /* --- SHOP --- */
        if (secMap.shop) {
          var sh = secMap.shop;
          var shopTitle = document.getElementById('shop-title');
          var shopSub = document.querySelector('.section--shop .section-subtitle');
          if (shopTitle) shopTitle.textContent = lang === 'en' ? sh.titulo_en : sh.titulo_pt;
          if (shopSub) shopSub.textContent = lang === 'en' ? sh.subtitulo_en : sh.subtitulo_pt;
        }

        /* --- JOURNAL --- */
        if (secMap.journal) {
          var jr = secMap.journal;
          var journalTitle = document.getElementById('journal-title');
          var journalSub = document.querySelector('.section--journal .section-subtitle');
          if (journalTitle) journalTitle.textContent = lang === 'en' ? jr.titulo_en : jr.titulo_pt;
          if (journalSub) journalSub.textContent = lang === 'en' ? jr.subtitulo_en : jr.subtitulo_pt;
        }

        /* --- DEPOIMENTOS --- */
        if (secMap.depoimentos) {
          var dp = secMap.depoimentos;
          var depTitle = document.getElementById('testimonials-title');
          if (depTitle) depTitle.textContent = lang === 'en' ? dp.titulo_en : dp.titulo_pt;
          /* Parse testimonials from conteudo */
          var depContent = lang === 'en' ? dp.conteudo_en : dp.conteudo_pt;
          if (depContent) {
            var depGrid = document.querySelector('.testimonials-grid');
            if (depGrid) {
              var depBlocos = depContent.split('\n\n').filter(function(b) { return b.trim(); });
              var depHtml = '';
              depBlocos.forEach(function(bloco, i) {
                var linhas = bloco.split('\n');
                var quote = '', author = '', origin = '';
                linhas.forEach(function(l) {
                  var trimmed = l.trim();
                  if (trimmed.match(/^[""\u201C]/)) {
                    quote = trimmed.replace(/^[""\u201C]/, '').replace(/[""\u201D]$/, '');
                  } else if (trimmed.match(/^[\u2014—-]\s*/)) {
                    var parts = trimmed.replace(/^[\u2014—-]\s*/, '').split(',');
                    author = parts[0] ? parts[0].trim() : '';
                    origin = parts.slice(1).join(',').trim();
                  }
                });
                if (quote && author) {
                  var delay = i > 0 ? ' reveal--delay-' + i : '';
                  depHtml += '<blockquote class="testimonial-card reveal' + delay + '">' +
                    '<p class="testimonial-quote">\u201C' + quote + '\u201D</p>' +
                    '<footer class="testimonial-author">' +
                      '<span class="testimonial-name">' + author + '</span>' +
                      (origin ? '<span class="testimonial-origin">' + origin + '</span>' : '') +
                    '</footer></blockquote>';
                }
              });
              if (depHtml) depGrid.innerHTML = depHtml;
            }
          }
        }

        /* --- FAQ --- */
        if (secMap.faq) {
          var fq = secMap.faq;
          var faqTitle = document.getElementById('faq-title');
          if (faqTitle) faqTitle.textContent = lang === 'en' ? fq.titulo_en : fq.titulo_pt;
          /* Parse Q&A from conteudo */
          var faqContent = lang === 'en' ? fq.conteudo_en : fq.conteudo_pt;
          if (faqContent) {
            var faqAccordion = document.querySelector('.faq-accordion');
            if (faqAccordion) {
              var blocos = faqContent.split('\n\n').filter(function(b) { return b.trim(); });
              var faqHtml = '';
              blocos.forEach(function(bloco) {
                var linhas = bloco.split('\n');
                var pergunta = '', resposta = '';
                linhas.forEach(function(l) {
                  if (l.match(/^[PQ]:\s*/)) pergunta = l.replace(/^[PQ]:\s*/, '');
                  else if (l.match(/^[RA]:\s*/)) resposta = l.replace(/^[RA]:\s*/, '');
                });
                if (pergunta && resposta) {
                  faqHtml += '<details class="faq-item"><summary class="faq-question">' + pergunta + '</summary><div class="faq-answer">' + resposta + '</div></details>';
                }
              });
              if (faqHtml) faqAccordion.innerHTML = faqHtml;
            }
          }
        }

        /* --- CONTATO (slug: 'contact' or 'contato') --- */
        var ct = secMap.contact || secMap.contato;
        if (ct) {
          var contactTitle = document.getElementById('contact-title');
          var contactDesc = document.querySelector('.contact-description');
          var contactWa = document.querySelector('.contact-whatsapp-btn');
          if (contactTitle) contactTitle.textContent = lang === 'en' ? ct.titulo_en : ct.titulo_pt;
          if (contactDesc) contactDesc.textContent = lang === 'en' ? ct.conteudo_en : ct.conteudo_pt;
          if (contactWa && ct.botao_url) contactWa.href = ct.botao_url;
          if (contactWa) {
            var waTxt = lang === 'en' ? ct.botao_texto_en : ct.botao_texto_pt;
            if (waTxt) contactWa.textContent = waTxt;
          }
        }

        /* --- Hide invisible sections --- */
        var sectionMap = {
          hero: '.hero',
          experience: '.section--experience',
          about: '.section--experience',
          book: '.section--book',
          radio: '.section--radio',
          shop: '.section--shop',
          journal: '.section--journal',
          depoimentos: '.section--testimonials',
          faq: '.section--faq',
          contact: '.section--contact',
          contato: '.section--contact',
        };
        Object.keys(sectionMap).forEach(function(slug) {
          var secao = secMap[slug];
          var el = document.querySelector(sectionMap[slug]);
          if (el && secao && secao.visivel === false) {
            el.style.display = 'none';
          }
        });
      })
      .catch(function (err) {
        console.warn('Failed to load site sections:', err.message);
      });
  }

  /* ==========================================================================
     10. CONTACT FORM — Supabase POST
     ========================================================================== */

  function showToast(message, isError) {
    /* Remove existing toast */
    var existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    var toast = document.createElement('div');
    toast.className = 'toast-notification' + (isError ? ' toast--error' : ' toast--success');
    toast.textContent = message;
    toast.setAttribute('role', 'alert');
    document.body.appendChild(toast);

    /* Trigger reflow then add visible class */
    toast.offsetHeight; // eslint-disable-line no-unused-expressions
    toast.classList.add('toast--visible');

    setTimeout(function () {
      toast.classList.remove('toast--visible');
      setTimeout(function () { toast.remove(); }, 400);
    }, 4000);
  }

  var contactForm = document.getElementById('contact-form');

  contactForm.addEventListener('submit', function (e) {
    e.preventDefault();

    var nameInput = document.getElementById('contact-name');
    var emailInput = document.getElementById('contact-email');
    var messageInput = document.getElementById('contact-message');

    var name = nameInput.value.trim();
    var email = emailInput.value.trim();
    var message = messageInput.value.trim();

    if (!name || !email || !message) return;

    /* Disable button while sending */
    var submitBtn = contactForm.querySelector('button[type="submit"]');
    var originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = currentLang === 'pt' ? 'Enviando...' : 'Sending...';

    supabaseInsert('mensagens_contato', {
      nome: name,
      email: email,
      mensagem: message,
    })
      .then(function (ok) {
        if (ok) {
          showToast(translations[currentLang].contact_success, false);
          contactForm.reset();
        } else {
          showToast(translations[currentLang].contact_error, true);
        }
      })
      .catch(function () {
        showToast(translations[currentLang].contact_error, true);
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      });
  });

  /* ==========================================================================
     11. COOKIE BANNER
     ========================================================================== */
  function initCookieBanner() {
    if (localStorage.getItem('labareda-cookies-accepted')) {
      return;
    }

    /* Show banner after a short delay */
    setTimeout(function () {
      cookieBanner.classList.add('visible');
    }, 1500);
  }

  cookieAccept.addEventListener('click', function () {
    localStorage.setItem('labareda-cookies-accepted', 'true');
    cookieBanner.classList.add('hiding');
    cookieBanner.classList.remove('visible');

    setTimeout(function () {
      cookieBanner.style.display = 'none';
    }, 600);
  });

  /* ==========================================================================
     12. SMOOTH SCROLL FOR ANCHOR LINKS
     ========================================================================== */
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (targetId === '#' || targetId === '#airbnb') return;

      var target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();
      var headerOffset = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-height'), 10) || 72;

      window.scrollTo({
        top: target.offsetTop - headerOffset,
        behavior: 'smooth',
      });
    });
  });

  /* ==========================================================================
     13. ACTIVE NAV HIGHLIGHT
     ========================================================================== */
  function initActiveNav() {
    var sections = document.querySelectorAll('section[id]');
    var navLinks = document.querySelectorAll('.nav-link');

    if (!('IntersectionObserver' in window)) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var id = entry.target.id;
            navLinks.forEach(function (link) {
              link.classList.toggle('active', link.getAttribute('href') === '#' + id);
            });
          }
        });
      },
      { threshold: 0.3, rootMargin: '-20% 0px -50% 0px' }
    );

    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ==========================================================================
     14. CART SYSTEM
     ========================================================================== */
  var CART_KEY = 'labareda-cart';
  var SESSION_KEY = 'labareda-session-id';

  function getSessionId() {
    var sid = localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = 'sess_' + Date.now() + '_' + Math.random().toString(36).substring(2, 10);
      localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  }

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
  }

  function updateCartBadge() {
    var cart = getCart();
    var badge = document.getElementById('cart-badge');
    var totalItems = cart.reduce(function (sum, item) { return sum + item.quantidade; }, 0);
    if (badge) {
      badge.textContent = totalItems;
      badge.style.display = totalItems > 0 ? 'flex' : 'none';
    }
  }

  /* Chave que identifica uma linha do carrinho: mesmo produto em tamanhos
     diferentes = linhas diferentes, pra nao misturar estoque de P com M etc. */
  function cartItemKey(produtoId, tamanho) {
    return produtoId + (tamanho ? '|' + tamanho : '');
  }

  function addToCart(product, qty, tamanho) {
    tamanho = tamanho || null;
    var cart = getCart();
    var existing = null;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].produto_id === product.id && (cart[i].tamanho || null) === tamanho) {
        existing = cart[i];
        break;
      }
    }

    var imgUrl = '';
    if (product.imagens && product.imagens.length > 0) {
      imgUrl = product.imagens[0];
    } else if (product.imagem_url) {
      imgUrl = product.imagem_url;
    }

    var nome = currentLang === 'pt' ? (product.nome_pt || product.nome) : (product.nome_en || product.nome_pt || product.nome);
    var preco = product.preco_promocional && parseFloat(product.preco_promocional) > 0 && parseFloat(product.preco_promocional) < parseFloat(product.preco)
      ? parseFloat(product.preco_promocional)
      : parseFloat(product.preco);
    var estoqueMax = getEstoqueDisponivel(product, tamanho);

    if (existing) {
      existing.quantidade = Math.min(existing.quantidade + qty, estoqueMax || 99);
      existing.nome = nome;
      existing.peso_gramas = product.peso_gramas || null;
      existing.frete_comprimento = product.frete_comprimento || null;
      existing.frete_largura = product.frete_largura || null;
      existing.frete_altura = product.frete_altura || null;
    } else {
      cart.push({
        produto_id: product.id,
        tamanho: tamanho,
        nome: nome,
        preco: preco,
        quantidade: Math.min(qty, estoqueMax || 99),
        imagem_url: imgUrl,
        peso_gramas: product.peso_gramas || null,
        frete_comprimento: product.frete_comprimento || null,
        frete_largura: product.frete_largura || null,
        frete_altura: product.frete_altura || null,
      });
    }

    saveCart(cart);
    showToast(translations[currentLang].product_added, false);
  }

  function removeFromCart(cartKey) {
    var cart = getCart().filter(function (item) { return cartItemKey(item.produto_id, item.tamanho) !== cartKey; });
    saveCart(cart);
    renderCartDrawer();
  }

  function updateCartItemQty(cartKey, delta) {
    var cart = getCart();
    for (var i = 0; i < cart.length; i++) {
      if (cartItemKey(cart[i].produto_id, cart[i].tamanho) === cartKey) {
        /* Limita pelo estoque real do produto/tamanho, nao so um teto fixo */
        var produtoAtual = loadedProducts.filter(function (p) { return p.id === cart[i].produto_id; })[0];
        var estoqueMax = produtoAtual ? getEstoqueDisponivel(produtoAtual, cart[i].tamanho) : 99;
        cart[i].quantidade = Math.max(1, Math.min(cart[i].quantidade + delta, estoqueMax || 99));
        break;
      }
    }
    saveCart(cart);
    renderCartDrawer();
  }

  function formatPrice(value) {
    return 'R$ ' + parseFloat(value).toFixed(2).replace('.', ',');
  }

  /* ---------- Cart Drawer ---------- */
  function openCartDrawer() {
    renderCartDrawer();
    document.getElementById('cart-overlay').classList.add('aberto');
    document.body.style.overflow = 'hidden';
  }

  function closeCartDrawer() {
    document.getElementById('cart-overlay').classList.remove('aberto');
    document.body.style.overflow = '';
  }

  function renderCartDrawer() {
    var cart = getCart();
    var emptyEl = document.getElementById('cart-empty');
    var itemsEl = document.getElementById('cart-items');
    var footerEl = document.getElementById('cart-drawer-footer');
    var subtotalEl = document.getElementById('cart-subtotal-value');

    if (cart.length === 0) {
      emptyEl.style.display = 'block';
      emptyEl.textContent = translations[currentLang].cart_empty;
      itemsEl.innerHTML = '';
      footerEl.style.display = 'none';
      return;
    }

    emptyEl.style.display = 'none';
    footerEl.style.display = 'flex';

    var removeLabel = translations[currentLang].cart_remove;
    var html = '';
    var subtotal = 0;

    cart.forEach(function (item) {
      subtotal += item.preco * item.quantidade;
      var imgHTML = item.imagem_url
        ? '<img src="' + item.imagem_url + '" alt="' + item.nome + '" loading="lazy">'
        : '<div class="cart-item__image-placeholder"></div>';
      var key = cartItemKey(item.produto_id, item.tamanho);
      var nomeComTamanho = item.nome + (item.tamanho ? ' <span class="cart-item__size">(' + item.tamanho + ')</span>' : '');

      html += '<div class="cart-item" data-cart-id="' + key + '">'
        + '<div class="cart-item__image">' + imgHTML + '</div>'
        + '<div class="cart-item__details">'
        + '<span class="cart-item__name">' + nomeComTamanho + '</span>'
        + '<span class="cart-item__price">' + formatPrice(item.preco) + '</span>'
        + '<div class="cart-item__controls">'
        + '<button class="cart-item__qty-btn" data-action="minus" data-id="' + key + '" type="button" aria-label="Diminuir">-</button>'
        + '<span class="cart-item__qty">' + item.quantidade + '</span>'
        + '<button class="cart-item__qty-btn" data-action="plus" data-id="' + key + '" type="button" aria-label="Aumentar">+</button>'
        + '<button class="cart-item__remove" data-action="remove" data-id="' + key + '" type="button">' + removeLabel + '</button>'
        + '</div>'
        + '</div>'
        + '</div>';
    });

    itemsEl.innerHTML = html;
    subtotalEl.textContent = formatPrice(subtotal);

    /* Bind cart item actions */
    itemsEl.querySelectorAll('[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var action = this.dataset.action;
        var id = this.dataset.id;
        if (action === 'minus') updateCartItemQty(id, -1);
        else if (action === 'plus') updateCartItemQty(id, 1);
        else if (action === 'remove') removeFromCart(id);
      });
    });
  }

  /* Cart drawer event bindings */
  document.getElementById('cart-toggle').addEventListener('click', openCartDrawer);

  document.getElementById('cart-drawer-close').addEventListener('click', closeCartDrawer);

  document.getElementById('cart-continue-btn').addEventListener('click', closeCartDrawer);

  document.getElementById('cart-overlay').addEventListener('click', function (e) {
    if (e.target === this) closeCartDrawer();
  });

  document.getElementById('cart-checkout-btn').addEventListener('click', function () {
    closeCartDrawer();
    openCheckout();
  });

  /* ==========================================================================
     15. PRODUCT DETAIL MODAL
     ========================================================================== */
  var currentProductForModal = null;
  var currentSelectedTamanho = null;
  var SIZE_ORDER = ['P', 'M', 'G', 'GG'];

  /* Estoque disponivel pro tamanho selecionado (ou o estoque total, se o produto nao tem tamanho) */
  function getEstoqueDisponivel(product, tamanho) {
    if (product.variantes_estoque && tamanho && product.variantes_estoque[tamanho] != null) {
      return product.variantes_estoque[tamanho];
    }
    return product.estoque != null ? product.estoque : 99;
  }

  /* Monta os botoes de tamanho (P/M/G/GG) quando o produto tem variantes_estoque.
     Tamanho ausente no objeto = produto nao vem nesse tamanho (nao aparece).
     Tamanho com 0 = esgotado nesse tamanho (aparece riscado, desabilitado). */
  function renderSizeSelector(product) {
    var wrap = document.getElementById('product-modal-sizes');
    var list = document.getElementById('product-modal-sizes-list');
    if (!product.variantes_estoque || typeof product.variantes_estoque !== 'object') {
      wrap.hidden = true;
      list.innerHTML = '';
      currentSelectedTamanho = null;
      return;
    }

    wrap.hidden = false;
    var variantes = product.variantes_estoque;
    var primeiroDisponivel = null;
    var html = '';
    SIZE_ORDER.filter(function (t) { return variantes[t] != null; }).forEach(function (t) {
      var esgotado = variantes[t] <= 0;
      if (!esgotado && primeiroDisponivel === null) primeiroDisponivel = t;
      html += '<button type="button" class="size-btn' + (esgotado ? ' size-btn--out' : '') + '" data-tamanho="' + t + '"' + (esgotado ? ' disabled' : '') + '>' + t + '</button>';
    });
    list.innerHTML = html;
    currentSelectedTamanho = primeiroDisponivel;

    list.querySelectorAll('.size-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (this.disabled) return;
        currentSelectedTamanho = this.dataset.tamanho;
        list.querySelectorAll('.size-btn').forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
        atualizarEstoqueQtyUI(product);
      });
    });
    var activeBtn = currentSelectedTamanho && list.querySelector('.size-btn[data-tamanho="' + currentSelectedTamanho + '"]');
    if (activeBtn) activeBtn.classList.add('active');
  }

  /* Atualiza o texto de estoque, o estado do botao "adicionar" e o max da quantidade,
     considerando o tamanho selecionado (quando o produto tem variantes). */
  function atualizarEstoqueQtyUI(product) {
    var stockEl = document.getElementById('product-modal-stock');
    var qtyInput = document.getElementById('product-modal-qty-input');
    var addBtn = document.getElementById('product-modal-add');
    var temTamanho = !!(product.variantes_estoque && typeof product.variantes_estoque === 'object');

    if (temTamanho && !currentSelectedTamanho) {
      stockEl.textContent = translations[currentLang].product_size_choose;
      stockEl.className = 'product-modal__stock';
      addBtn.disabled = true;
      addBtn.style.opacity = '0.5';
      qtyInput.value = 1;
      qtyInput.max = 1;
      return;
    }

    var estoque = getEstoqueDisponivel(product, currentSelectedTamanho);
    if (estoque <= 0) {
      stockEl.textContent = temTamanho ? translations[currentLang].product_size_out : translations[currentLang].product_out_of_stock;
      stockEl.className = 'product-modal__stock product-modal__stock--out';
      addBtn.disabled = true;
      addBtn.style.opacity = '0.5';
    } else if (estoque <= (product.estoque_minimo || 5)) {
      stockEl.textContent = translations[currentLang].product_low_stock + ' (' + estoque + ')';
      stockEl.className = 'product-modal__stock product-modal__stock--low';
      addBtn.disabled = false;
      addBtn.style.opacity = '';
    } else {
      stockEl.textContent = translations[currentLang].product_in_stock + ' (' + estoque + ')';
      stockEl.className = 'product-modal__stock';
      addBtn.disabled = false;
      addBtn.style.opacity = '';
    }

    var maxQty = Math.max(1, Math.min(estoque, 10));
    qtyInput.value = 1;
    qtyInput.max = maxQty;
  }

  function openProductModal(product) {
    if (!product) return;
    currentProductForModal = product;

    var modal = document.getElementById('product-modal');
    var galleryEl = document.getElementById('product-modal-gallery');
    var categoryEl = document.getElementById('product-modal-category');
    var nameEl = document.getElementById('product-modal-name');
    var descEl = document.getElementById('product-modal-description');
    var pricingEl = document.getElementById('product-modal-pricing');

    var nome = currentLang === 'pt' ? (product.nome_pt || product.nome) : (product.nome_en || product.nome_pt || product.nome);
    var desc = currentLang === 'pt' ? (product.descricao_pt || '') : (product.descricao_en || product.descricao_pt || '');
    var catName = product.categorias
      ? (currentLang === 'pt' ? product.categorias.nome_pt : product.categorias.nome_en)
      : '';

    nameEl.textContent = nome;
    categoryEl.textContent = catName;
    descEl.textContent = desc;

    /* Images */
    var images = [];
    if (product.imagens && product.imagens.length > 0) {
      images = product.imagens;
    } else if (product.imagem_url) {
      images = [product.imagem_url];
    }

    if (images.length > 0) {
      var mainImg = '<img src="' + images[0] + '" alt="' + nome + '" id="product-modal-main-img">';
      var thumbsHTML = '';
      if (images.length > 1) {
        thumbsHTML = '<div class="product-modal__gallery-thumbs">';
        images.forEach(function (img, i) {
          thumbsHTML += '<div class="product-modal__thumb' + (i === 0 ? ' active' : '') + '" data-img-idx="' + i + '">'
            + '<img src="' + img + '" alt="' + nome + ' ' + (i + 1) + '">'
            + '</div>';
        });
        thumbsHTML += '</div>';
      }
      galleryEl.innerHTML = mainImg + thumbsHTML;

      /* Thumb click handlers */
      galleryEl.querySelectorAll('.product-modal__thumb').forEach(function (thumb) {
        thumb.addEventListener('click', function () {
          var idx = parseInt(this.dataset.imgIdx, 10);
          document.getElementById('product-modal-main-img').src = images[idx];
          galleryEl.querySelectorAll('.product-modal__thumb').forEach(function (t) { t.classList.remove('active'); });
          this.classList.add('active');
        });
      });
    } else {
      galleryEl.innerHTML = '<div class="product-modal__gallery-placeholder"></div>';
    }

    /* Pricing */
    var preco = product.preco ? parseFloat(product.preco) : 0;
    var promoPreco = product.preco_promocional ? parseFloat(product.preco_promocional) : 0;
    var hasPromo = promoPreco > 0 && promoPreco < preco;

    if (hasPromo) {
      pricingEl.innerHTML = '<span class="product-modal__price-promo">' + formatPrice(promoPreco) + '</span>'
        + '<span class="product-modal__price-original">' + formatPrice(preco) + '</span>';
    } else {
      pricingEl.innerHTML = '<span class="product-modal__price">' + formatPrice(preco) + '</span>';
    }

    /* Tamanho (se o produto tiver variantes_estoque) + Estoque/Quantidade */
    renderSizeSelector(product);
    atualizarEstoqueQtyUI(product);

    modal.classList.add('aberto');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    document.getElementById('product-modal').classList.remove('aberto');
    document.body.style.overflow = '';
    currentProductForModal = null;
    currentSelectedTamanho = null;
  }

  /* Product modal event bindings */
  document.getElementById('product-modal-close').addEventListener('click', closeProductModal);

  document.getElementById('product-modal').addEventListener('click', function (e) {
    if (e.target === this) closeProductModal();
  });

  document.getElementById('qty-minus').addEventListener('click', function () {
    var input = document.getElementById('product-modal-qty-input');
    var val = parseInt(input.value, 10);
    if (val > 1) input.value = val - 1;
  });

  document.getElementById('qty-plus').addEventListener('click', function () {
    var input = document.getElementById('product-modal-qty-input');
    var val = parseInt(input.value, 10);
    var max = parseInt(input.max, 10) || 10;
    if (val < max) input.value = val + 1;
  });

  document.getElementById('product-modal-add').addEventListener('click', function () {
    if (!currentProductForModal) return;
    if (currentProductForModal.variantes_estoque && !currentSelectedTamanho) return;
    var qty = parseInt(document.getElementById('product-modal-qty-input').value, 10) || 1;
    addToCart(currentProductForModal, qty, currentSelectedTamanho);
    closeProductModal();
  });

  /* ==========================================================================
     16. CHECKOUT SYSTEM
     ========================================================================== */
  var checkoutStep = 1;
  var selectedFrete = null;
  var freteOpcoes = []; // opções retornadas pelo SuperFrete

  /* Volta o passo 3 do checkout pro estado inicial (botao "Confirmar Pedido"
     visivel, sem o botao de pagamento do Mercado Pago de um pedido anterior). */
  function resetMpWallet() {
    var container = document.getElementById('mp-wallet-container');
    var navRow = document.getElementById('checkout-nav-row-3');
    var termos = document.getElementById('checkout-termos-row');
    if (container) { container.style.display = 'none'; container.innerHTML = ''; }
    if (navRow) navRow.style.display = '';
    if (termos) termos.style.display = '';
    pararPix();
    desmontarBrick();
    pagamentoAtual = null;
    var area = document.getElementById('pagamento-area');
    var res = document.getElementById('pagamento-resultado');
    if (area) area.style.display = 'none';
    if (res) { res.style.display = 'none'; res.innerHTML = ''; }
  }

  /* ==========================================================================
     16b. PAGAMENTO DENTRO DO SITE (Payment Brick do Mercado Pago)
     Cartao, Pix e boleto sem conta Mercado Pago. O formulario e do MP (os
     dados do cartao viram um token no navegador); o pagamento e criado no
     servidor (/api/processar-pagamento) com o valor do banco. Se o Brick nao
     carregar, cai no link do Checkout Pro (fluxo antigo).
     ========================================================================== */
  var pagamentoAtual = null; /* { pedido_id, numero, token, total, public_key, preference_id, link, pagador } */
  var brickController = null;
  var pixTimer = null;
  var sdkMpPromise = null;

  function carregarSdkMp() {
    if (window.MercadoPago) return Promise.resolve();
    if (sdkMpPromise) return sdkMpPromise;
    sdkMpPromise = new Promise(function (resolve, reject) {
      var sc = document.createElement('script');
      sc.src = 'https://sdk.mercadopago.com/js/v2';
      sc.onload = function () { resolve(); };
      sc.onerror = function () { sdkMpPromise = null; reject(new Error('SDK do Mercado Pago nao carregou')); };
      document.head.appendChild(sc);
    });
    return sdkMpPromise;
  }

  function desmontarBrick() {
    if (brickController) {
      try { brickController.unmount(); } catch (e) { /* ja desmontado */ }
      brickController = null;
    }
  }

  function pararPix() {
    if (pixTimer) { clearInterval(pixTimer); pixTimer = null; }
  }

  function escAttr(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Fallback: link do Checkout Pro (pagina do Mercado Pago). */
  function mostrarLinkReserva(msg) {
    var t = translations[currentLang];
    var container = document.getElementById('mp-wallet-container');
    if (!container || !pagamentoAtual || !pagamentoAtual.link) return;
    container.innerHTML = '<p class="mp-redirect-msg">' + (msg || t.checkout_mp_redirect_msg) + '</p>'
      + '<a href="' + escAttr(pagamentoAtual.link) + '" class="btn btn--primary btn--large" style="width:100%;text-align:center;">'
      + (t.checkout_mp_redirect_btn || 'Ir para o pagamento') + '</a>';
    container.style.display = '';
  }

  function mostrarResultado(html) {
    desmontarBrick();
    var area = document.getElementById('pagamento-area');
    var res = document.getElementById('pagamento-resultado');
    if (area) area.style.display = 'none';
    if (res) { res.innerHTML = html; res.style.display = ''; }
  }

  function renderPagamento() {
    var p = pagamentoAtual;
    var t = translations[currentLang];
    var area = document.getElementById('pagamento-area');
    var res = document.getElementById('pagamento-resultado');
    var carregando = document.getElementById('pagamento-carregando');
    pararPix();
    desmontarBrick();
    if (res) { res.style.display = 'none'; res.innerHTML = ''; }
    if (!p.public_key) { mostrarLinkReserva(); return; }
    if (area) area.style.display = '';
    if (carregando) carregando.style.display = '';

    var metodos = { creditCard: 'all', debitCard: 'all', bankTransfer: 'all', ticket: 'all', maxInstallments: 12 };
    if (p.preference_id) metodos.mercadoPago = 'all';
    var pg = p.pagador || {};
    var ini = { amount: Number(p.total) };
    if (p.preference_id) ini.preferenceId = p.preference_id;
    ini.payer = { email: pg.email || '' };
    if (pg.first_name) ini.payer.firstName = pg.first_name;
    if (pg.last_name) ini.payer.lastName = pg.last_name;
    if (pg.identification && pg.identification.number) ini.payer.identification = pg.identification;

    carregarSdkMp().then(function () {
      var mp = new window.MercadoPago(p.public_key, { locale: currentLang === 'en' ? 'en-US' : 'pt-BR' });
      return mp.bricks().create('payment', 'payment-brick-container', {
        initialization: ini,
        customization: {
          paymentMethods: metodos,
          visual: {
            style: {
              theme: 'default',
              customVariables: {
                baseColor: '#AA3424',
                baseColorFirstVariant: '#8A2A1B',
                baseColorSecondVariant: '#C8531E',
                textPrimaryColor: '#2E2624',
                textSecondaryColor: '#6b5f56',
                buttonTextColor: '#F3E9D2',
                outlinePrimaryColor: '#d4c9b8',
                borderRadiusSmall: '4px',
                borderRadiusMedium: '6px',
                borderRadiusLarge: '8px',
              },
            },
          },
        },
        callbacks: {
          onReady: function () { if (carregando) carregando.style.display = 'none'; },
          onSubmit: function (dados) {
            /* "Conta Mercado Pago": o proprio Brick leva o cliente ao MP. */
            if (dados.selectedPaymentMethod === 'wallet_purchase' || !dados.formData) return Promise.resolve();
            return enviarPagamento(dados.formData);
          },
          onError: function (err) { console.error('Payment Brick:', err); },
        },
      });
    }).then(function (controller) {
      brickController = controller;
    }).catch(function (err) {
      console.error('Falha ao montar o pagamento:', err);
      if (area) area.style.display = 'none';
      mostrarLinkReserva(t.pay_fallback_msg);
    });
  }

  function enviarPagamento(formData) {
    var p = pagamentoAtual;
    var t = translations[currentLang];
    return new Promise(function (resolve, reject) {
      fetch('/api/processar-pagamento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pedido_id: p.pedido_id,
          t: p.token,
          tentativa: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
          formData: formData,
        }),
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d || {} }; }); })
        .then(function (res) {
          var d = res.d;
          if (d.status === 'approved') { resolve(); mostrarAprovado(); return; }
          if (!res.ok || !d.ok) {
            showToast(d.erro || t.pay_error, true);
            reject();
            return;
          }
          resolve();
          if (d.metodo === 'pix' && d.pix && d.pix.qr_code) mostrarPix(d.pix);
          else if (d.metodo === 'boleto' && d.boleto) mostrarBoleto(d.boleto);
          else if (d.status === 'rejected') mostrarFalha(t.pay_rejected_title, d.mensagem || t.pay_error);
          else mostrarFalha(t.pay_review_title, d.mensagem || '', true);
        })
        .catch(function (err) {
          console.error('processar-pagamento:', err);
          showToast(t.pay_error, true);
          reject();
        });
    });
  }

  function copiarTexto(texto, msgOk) {
    var ok = function () { showToast(msgOk); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok).catch(function () { copiarFallback(texto); ok(); });
    } else { copiarFallback(texto); ok(); }
  }
  function copiarFallback(texto) {
    var ta = document.createElement('textarea');
    ta.value = texto; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* sem suporte */ }
    document.body.removeChild(ta);
  }

  function botaoOutraForma() {
    return '<button type="button" class="btn btn--outline pagamento-outra" data-acao="outra-forma">'
      + translations[currentLang].pay_other_method + '</button>';
  }

  function mostrarPix(pix) {
    var t = translations[currentLang];
    var validade = '';
    if (pix.expira_em) {
      var d = new Date(pix.expira_em);
      if (!isNaN(d.getTime())) {
        validade = '<p class="pix__validade">' + t.pix_valid_until + ' '
          + d.toLocaleString(currentLang === 'en' ? 'en-US' : 'pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</p>';
      }
    }
    mostrarResultado(
      '<div class="pix">'
      + '<h3 class="pagamento__titulo">' + t.pix_title + '</h3>'
      + '<p class="pix__texto">' + t.pix_instructions + '</p>'
      + (pix.qr_code_base64 ? '<img class="pix__qr" alt="QR Code Pix" src="data:image/png;base64,' + escAttr(pix.qr_code_base64) + '">' : '')
      + '<p class="pix__label">' + t.pix_copy_label + '</p>'
      + '<div class="pix__copia"><input type="text" readonly value="' + escAttr(pix.qr_code) + '" aria-label="' + escAttr(t.pix_copy_label) + '">'
      + '<button type="button" class="btn btn--primary" data-acao="copiar-pix">' + t.pix_copy_btn + '</button></div>'
      + '<p class="pix__status"><span class="pix__pulso" aria-hidden="true"></span>' + t.pix_waiting + '</p>'
      + validade
      + botaoOutraForma()
      + '</div>'
    );
    var res = document.getElementById('pagamento-resultado');
    res.querySelector('[data-acao="copiar-pix"]').addEventListener('click', function () { copiarTexto(pix.qr_code, t.pix_copied); });
    res.querySelector('[data-acao="outra-forma"]').addEventListener('click', renderPagamento);
    acompanharPix();
  }

  /* Confere o pedido a cada 5s ate o Pix cair (no maximo 30 min). */
  function acompanharPix() {
    var p = pagamentoAtual;
    var inicio = Date.now();
    pararPix();
    pixTimer = setInterval(function () {
      if (!pagamentoAtual || Date.now() - inicio > 30 * 60 * 1000) { pararPix(); return; }
      fetch('/api/consultar-pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numero: p.numero, t: p.token }),
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var st = d && d.pedido && d.pedido.status;
          if (['pago', 'preparando', 'enviado', 'entregue'].indexOf(st) >= 0) mostrarAprovado();
        })
        .catch(function () { /* tenta de novo no proximo ciclo */ });
    }, 5000);
  }

  function mostrarBoleto(b) {
    var t = translations[currentLang];
    mostrarResultado(
      '<div class="pix">'
      + '<h3 class="pagamento__titulo">' + t.boleto_title + '</h3>'
      + '<p class="pix__texto">' + t.boleto_instructions + '</p>'
      + (b.url ? '<a class="btn btn--primary btn--large pagamento-largo" href="' + escAttr(b.url) + '" target="_blank" rel="noopener">' + t.boleto_open + '</a>' : '')
      + (b.codigo
        ? '<p class="pix__label">' + t.boleto_line_label + '</p>'
          + '<div class="pix__copia"><input type="text" readonly value="' + escAttr(b.codigo) + '" aria-label="' + escAttr(t.boleto_line_label) + '">'
          + '<button type="button" class="btn btn--primary" data-acao="copiar-boleto">' + t.pix_copy_btn + '</button></div>'
        : '')
      + '<button type="button" class="btn btn--outline pagamento-outra" data-acao="concluir">' + t.pay_done_btn + '</button>'
      + '</div>'
    );
    var res = document.getElementById('pagamento-resultado');
    var cp = res.querySelector('[data-acao="copiar-boleto"]');
    if (cp) cp.addEventListener('click', function () { copiarTexto(b.codigo, t.boleto_copied); });
    res.querySelector('[data-acao="concluir"]').addEventListener('click', closeCheckout);
  }

  function mostrarFalha(titulo, msg, emAnalise) {
    var t = translations[currentLang];
    mostrarResultado(
      '<div class="pix">'
      + '<h3 class="pagamento__titulo">' + titulo + '</h3>'
      + (msg ? '<p class="pix__texto">' + escAttr(msg) + '</p>' : '')
      + (emAnalise
        ? '<button type="button" class="btn btn--primary pagamento-outra" data-acao="concluir">' + t.pay_done_btn + '</button>'
        : '<button type="button" class="btn btn--primary pagamento-outra" data-acao="outra-forma">' + t.pay_retry + '</button>')
      + '</div>'
    );
    var res = document.getElementById('pagamento-resultado');
    var b1 = res.querySelector('[data-acao="outra-forma"]');
    if (b1) b1.addEventListener('click', renderPagamento);
    var b2 = res.querySelector('[data-acao="concluir"]');
    if (b2) b2.addEventListener('click', closeCheckout);
  }

  function mostrarAprovado() {
    var numero = pagamentoAtual && pagamentoAtual.numero;
    pararPix();
    desmontarBrick();
    for (var i = 1; i <= 3; i++) {
      var el = document.getElementById('checkout-step-' + i);
      if (el) el.style.display = 'none';
    }
    var steps = document.getElementById('checkout-steps');
    if (steps) steps.style.display = 'none';
    var num = document.getElementById('checkout-success-number');
    if (num) num.textContent = numero ? '#' + numero : '';
    var msg = document.querySelector('#checkout-success .checkout-success__msg');
    if (msg) msg.textContent = translations[currentLang].pay_approved_msg;
    document.getElementById('checkout-success').style.display = 'block';
  }

  function openCheckout() {
    var cart = getCart();
    if (cart.length === 0) return;

    checkoutStep = 1;
    selectedFrete = null;
    freteOpcoes = [];
    resetMpWallet();
    showCheckoutStep(1);

    document.getElementById('checkout-modal').classList.add('aberto');
    document.body.style.overflow = 'hidden';
  }

  function closeCheckout() {
    pararPix();
    document.getElementById('checkout-modal').classList.remove('aberto');
    document.body.style.overflow = '';
  }

  function showCheckoutStep(step) {
    checkoutStep = step;
    for (var i = 1; i <= 3; i++) {
      var el = document.getElementById('checkout-step-' + i);
      if (el) el.style.display = i === step ? 'block' : 'none';
    }
    document.getElementById('checkout-success').style.display = 'none';
    document.getElementById('checkout-steps').style.display = '';

    /* Update step indicators */
    document.querySelectorAll('.checkout-step-dot').forEach(function (dot) {
      var s = parseInt(dot.dataset.step, 10);
      dot.classList.remove('active', 'done');
      if (s === step) dot.classList.add('active');
      else if (s < step) dot.classList.add('done');
    });
  }

  /* ---- SuperFrete: cotação de frete por CEP ---- */
  var freteLoading = false;

  function calcularFreteSuperFrete(cep) {
    var container = document.getElementById('checkout-frete-options');
    var cepLimpo = (cep || '').replace(/\D/g, '');

    if (!cepLimpo || cepLimpo.length !== 8) {
      container.innerHTML = '<p class="checkout-frete-hint">' + (currentLang === 'en' ? 'Enter your ZIP code to calculate shipping.' : 'Informe seu CEP para calcular o frete.') + '</p>';
      selectedFrete = null;
      return;
    }

    if (freteLoading) return;
    freteLoading = true;
    selectedFrete = null;
    container.innerHTML = '<p class="checkout-frete-hint">' + (currentLang === 'en' ? 'Calculating shipping...' : 'Calculando frete...') + '</p>';

    /* Calcula dimensões dinâmicas do pacote baseado nos itens do carrinho.
       Para cada eixo, usa a maior dimensão entre os itens (empilhamento).
       Altura é somada (itens empilhados), comprimento e largura usam o maior. */
    var cartItems = getCart();
    var pkgWeight = 0, pkgHeight = 0, pkgWidth = 0, pkgLength = 0;
    cartItems.forEach(function(i) {
      var qty = i.quantidade || i.quantity || 1;
      pkgWeight += ((i.peso_gramas || 200) / 1000) * qty;
      var h = i.frete_altura || 5;
      var w = i.frete_largura || 20;
      var l = i.frete_comprimento || 30;
      pkgHeight += h * qty;
      if (w > pkgWidth) pkgWidth = w;
      if (l > pkgLength) pkgLength = l;
    });

    fetch('/api/cotacao-frete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cep_destino: cepLimpo,
        package: {
          height: Math.max(2, Math.ceil(pkgHeight)),
          width: Math.max(11, Math.ceil(pkgWidth)),
          length: Math.max(16, Math.ceil(pkgLength)),
          weight: Math.max(0.3, pkgWeight)
        }
      }),
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        freteLoading = false;
        if (data.erro) {
          container.innerHTML = '<p class="checkout-frete-hint" style="color:var(--terracota)">' + data.erro + '</p>';
          return;
        }
        freteOpcoes = Array.isArray(data) ? data : [];
        renderFreteOpcoesSuperFrete();
      })
      .catch(function () {
        freteLoading = false;
        container.innerHTML = '<p class="checkout-frete-hint" style="color:var(--terracota)">' + (currentLang === 'en' ? 'Error calculating shipping. Try again.' : 'Erro ao calcular frete. Tente novamente.') + '</p>';
      });
  }

  function renderFreteOpcoesSuperFrete() {
    var container = document.getElementById('checkout-frete-options');
    if (freteOpcoes.length === 0) {
      container.innerHTML = '<p class="checkout-frete-hint">' + (currentLang === 'en' ? 'No shipping options available for this ZIP code.' : 'Nenhuma opção de frete disponível para este CEP.') + '</p>';
      selectedFrete = null;
      return;
    }

    var daysLabel = currentLang === 'en' ? 'business days' : 'dias úteis';
    var html = '';

    freteOpcoes.forEach(function (op, idx) {
      var selected = idx === 0 ? ' selected' : '';
      var checked = idx === 0 ? 'checked' : '';
      var prazoTxt = op.prazo_range
        ? op.prazo_range.min + '-' + op.prazo_range.max + ' ' + daysLabel
        : (op.prazo_dias || '') + ' ' + daysLabel;

      html += '<label class="frete-option' + selected + '">'
        + '<input type="radio" name="frete" value="' + idx + '" ' + checked + '>'
        + '<div class="frete-option__info">'
        + '<span class="frete-option__region">' + (op.nome || '') + (op.transportadora ? ' (' + op.transportadora + ')' : '') + '</span>'
        + '<span class="frete-option__prazo">' + prazoTxt + '</span>'
        + '</div>'
        + '<span class="frete-option__price">' + formatPrice(op.preco || 0) + '</span>'
        + '</label>';

      if (idx === 0) {
        selectedFrete = {
          id: op.id || '',
          nome: op.nome || '',
          regiao: op.nome || '',
          valor: parseFloat(op.preco || 0),
          prazo: op.prazo_dias || '',
          transportadora: op.transportadora || '',
        };
      }
    });

    container.innerHTML = html;

    /* Bind radio change */
    container.querySelectorAll('input[name="frete"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        var idx = parseInt(this.value, 10);
        container.querySelectorAll('.frete-option').forEach(function (opt) { opt.classList.remove('selected'); });
        this.closest('.frete-option').classList.add('selected');

        var op = freteOpcoes[idx];
        if (op) {
          selectedFrete = {
            id: op.id || '',
            nome: op.nome || '',
            regiao: op.nome || '',
            valor: parseFloat(op.preco || 0),
            prazo: op.prazo_dias || '',
            transportadora: op.transportadora || '',
          };
        }
      });
    });
  }

  /* Compatibilidade: renderFreteOptions chamada pelo evento de estado */
  function renderFreteOptions(estado) {
    var cepEl = document.getElementById('checkout-cep');
    var cep = cepEl ? cepEl.value : '';
    if (cep && cep.replace(/\D/g, '').length === 8) {
      calcularFreteSuperFrete(cep);
    }
  }

  function renderCheckoutSummary() {
    var cart = getCart();
    var summaryEl = document.getElementById('checkout-summary');
    var totalsEl = document.getElementById('checkout-totals');

    var subtotal = 0;
    var html = '';
    cart.forEach(function (item) {
      var lineTotal = item.preco * item.quantidade;
      subtotal += lineTotal;
      html += '<div class="checkout-summary-item">'
        + '<span class="checkout-summary-item__name">' + item.nome + '</span>'
        + '<span class="checkout-summary-item__qty">x' + item.quantidade + '</span>'
        + '<span class="checkout-summary-item__price">' + formatPrice(lineTotal) + '</span>'
        + '</div>';
    });
    summaryEl.innerHTML = html;

    var freteVal = selectedFrete ? selectedFrete.valor : 0;
    var total = subtotal + freteVal;

    var t = translations[currentLang];
    totalsEl.innerHTML = '<div class="checkout-total-line">'
      + '<span>' + t.checkout_subtotal + '</span>'
      + '<span>' + formatPrice(subtotal) + '</span>'
      + '</div>'
      + '<div class="checkout-total-line">'
      + '<span>' + t.checkout_shipping_label + (selectedFrete ? ' (' + selectedFrete.regiao + ')' : '') + '</span>'
      + '<span>' + formatPrice(freteVal) + '</span>'
      + '</div>'
      + '<div class="checkout-total-line checkout-total-line--grand">'
      + '<span>' + t.checkout_total + '</span>'
      + '<span>' + formatPrice(total) + '</span>'
      + '</div>';
  }

  /* Checkout event bindings */
  document.getElementById('checkout-close').addEventListener('click', closeCheckout);

  document.getElementById('checkout-modal').addEventListener('click', function (e) {
    if (e.target === this) closeCheckout();
  });

  /* Step 1 -> go directly to step 2 (no email verification) */
  document.getElementById('checkout-next-1').addEventListener('click', function () {
    var nome = document.getElementById('checkout-nome').value.trim();
    var email = document.getElementById('checkout-email').value.trim();
    var telefone = document.getElementById('checkout-telefone').value.trim();
    var cpf = document.getElementById('checkout-cpf').value.trim();

    if (!nome || !email || !telefone || !cpf) {
      showToast(translations[currentLang].checkout_fill_fields, true);
      return;
    }
    if (!documentoValido(cpf)) {
      showToast(translations[currentLang].checkout_cpf_invalid, true);
      return;
    }

    showCheckoutStep(2);
  });

  /* Step 2 -> Step 3 */
  document.getElementById('checkout-next-2').addEventListener('click', function () {
    var rua = document.getElementById('checkout-rua').value.trim();
    var numero = document.getElementById('checkout-numero').value.trim();
    var bairro = document.getElementById('checkout-bairro').value.trim();
    var cidade = document.getElementById('checkout-cidade').value.trim();
    var estado = document.getElementById('checkout-estado').value;

    if (!rua || !numero || !bairro || !cidade || !estado) {
      showToast(translations[currentLang].checkout_fill_fields, true);
      return;
    }

    if (!selectedFrete) {
      showToast(translations[currentLang].checkout_select_shipping, true);
      return;
    }

    renderCheckoutSummary();
    showCheckoutStep(3);
  });

  /* Back buttons */
  document.getElementById('checkout-back-2').addEventListener('click', function () {
    showCheckoutStep(1);
  });

  document.getElementById('checkout-back-3').addEventListener('click', function () {
    showCheckoutStep(2);
  });

  /* Auto-calculate frete on estado change (fallback) */
  document.getElementById('checkout-estado').addEventListener('change', function () {
    renderFreteOptions(this.value);
  });

  /* CEP automatico: ao digitar o CEP, puxa endereco (ViaCEP) e calcula
     frete via SuperFrete. Usuario so preenche numero/complemento. */
  (function () {
    var cepEl = document.getElementById('checkout-cep');
    if (!cepEl) return;
    function buscarCep() {
      var cep = (cepEl.value || '').replace(/\D/g, '');
      if (cep.length !== 8) return;
      cepEl.disabled = true;

      /* 1. ViaCEP: preenche endereço */
      fetch('https://viacep.com.br/ws/' + cep + '/json/')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && !d.erro) {
            if (d.logradouro) document.getElementById('checkout-rua').value = d.logradouro;
            if (d.bairro) document.getElementById('checkout-bairro').value = d.bairro;
            if (d.localidade) document.getElementById('checkout-cidade').value = d.localidade;
            var estadoEl = document.getElementById('checkout-estado');
            if (d.uf && estadoEl) estadoEl.value = d.uf;
            var numEl = document.getElementById('checkout-numero');
            if (numEl) numEl.focus();
          }
        })
        .catch(function () {})
        .finally(function () { cepEl.disabled = false; });

      /* 2. SuperFrete: calcula frete */
      calcularFreteSuperFrete(cep);
    }
    cepEl.addEventListener('blur', buscarCep);
    cepEl.addEventListener('input', function () {
      if ((cepEl.value || '').replace(/\D/g, '').length === 8) buscarCep();
    });
  })();

  /* CPF (ou CNPJ) com digito verificador — obrigatorio para a nota fiscal */
  function documentoValido(valor) {
    var d = String(valor || '').replace(/\D/g, '');
    if (/^(\d)\1+$/.test(d)) return false;
    if (d.length === 11) {
      for (var t = 9; t < 11; t++) {
        var s = 0;
        for (var i = 0; i < t; i++) s += Number(d[i]) * (t + 1 - i);
        if (((s * 10) % 11) % 10 !== Number(d[t])) return false;
      }
      return true;
    }
    if (d.length === 14) {
      var dv = function (n) {
        var pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        var s2 = 0;
        for (var j = 0; j < n; j++) s2 += Number(d[j]) * pesos[j];
        var r = s2 % 11;
        return r < 2 ? 0 : 11 - r;
      };
      return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
    }
    return false;
  }

  /* Confirm Order */
  document.getElementById('checkout-confirm').addEventListener('click', function () {
    var btn = this;
    var origText = btn.textContent;
    var cart = getCart();
    if (cart.length === 0) return;

    var aceite = document.getElementById('checkout-termos');
    if (aceite && !aceite.checked) {
      showToast(translations[currentLang].checkout_terms_required, true);
      aceite.focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = translations[currentLang].checkout_sending;

    var nome = document.getElementById('checkout-nome').value.trim();
    var email = document.getElementById('checkout-email').value.trim();
    var telefone = document.getElementById('checkout-telefone').value.trim();
    var cpf = document.getElementById('checkout-cpf').value.trim() || null;

    var endereco = {
      rua: document.getElementById('checkout-rua').value.trim(),
      numero: document.getElementById('checkout-numero').value.trim(),
      complemento: document.getElementById('checkout-complemento').value.trim(),
      bairro: document.getElementById('checkout-bairro').value.trim(),
      cidade: document.getElementById('checkout-cidade').value.trim(),
      estado: document.getElementById('checkout-estado').value,
      cep: document.getElementById('checkout-cep').value.trim(),
    };

    /* A loja NAO grava mais direto no banco. Manda o carrinho + dados do
       cliente para a funcao SEGURA no servidor, que cria o pedido (com a
       chave secreta, validando precos) e devolve o link do Mercado Pago. */
    var itensCarrinho = cart.map(function (item) {
      return { produto_id: item.produto_id, quantidade: item.quantidade, tamanho: item.tamanho || null };
    });

    fetch('/api/criar-pagamento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cliente: { nome: nome, email: email, telefone: telefone, cpf: cpf, endereco: endereco },
        itens: itensCarrinho,
        frete: selectedFrete ? { regiao: selectedFrete.regiao, valor: selectedFrete.valor, service_id: selectedFrete.id, service_name: selectedFrete.nome } : { valor: 0 },
        aceite_termos: true,
      }),
    })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok || !data.ok) {
            var errServidor = new Error((data && data.erro) || 'Falha ao iniciar o pagamento');
            errServidor.doServidor = !!(data && data.erro);
            throw errServidor;
          }

          var link = data.init_point || data.sandbox_init_point || '';

          /* Pedido criado e estoque reservado: o carrinho ja virou pedido. */
          saveCart([]);
          updateCartBadge();

          /* Pagamento dentro do site (cartao, Pix, boleto — sem conta MP).
             Se o formulario do Mercado Pago nao carregar, renderPagamento cai
             no link do Checkout Pro. */
          var navRow = document.getElementById('checkout-nav-row-3');
          var termosRow = document.getElementById('checkout-termos-row');
          if (navRow) navRow.style.display = 'none';
          if (termosRow) termosRow.style.display = 'none';
          pagamentoAtual = {
            pedido_id: data.pedido_id,
            numero: data.pedido_numero,
            token: data.pedido_token,
            total: data.total,
            public_key: data.mp_public_key,
            preference_id: data.preference_id,
            link: link,
            pagador: data.pagador || { email: email },
          };
          renderPagamento();
        });
      })
      .catch(function (err) {
        console.error('Checkout error:', err);
        /* Erros de validacao do servidor (estoque, frete mudou etc.) sao
           mostrados como vieram; o resto vira a mensagem generica. */
        showToast(err && err.doServidor ? err.message : translations[currentLang].checkout_error, true);
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = origText;
      });
  });

  /* Success close */
  document.getElementById('checkout-success-close').addEventListener('click', closeCheckout);

  /* Retorno do Mercado Pago (back_urls): mostra feedback ao cliente */
  (function () {
    var params = new URLSearchParams(window.location.search);
    var pg = params.get('pagamento');
    if (!pg) return;
    var num = params.get('pedido');
    var t = translations[currentLang] || {};
    if (pg === 'sucesso') {
      showToast((t.checkout_paid_ok || 'Pagamento aprovado! Pedido') + (num ? ' #' + num : ''));
    } else if (pg === 'pendente') {
      showToast(t.checkout_paid_pending || 'Pagamento pendente. Você receberá a confirmação em breve.');
    } else if (pg === 'falhou') {
      showToast(t.checkout_paid_fail || 'Pagamento não concluído. Tente novamente.', true);
    }
    /* Limpa os parâmetros da URL para não repetir o aviso ao recarregar */
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname + '#shop');
    }
  })();

  /* Escape key for all modals */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var productModal = document.getElementById('product-modal');
      if (productModal && productModal.classList.contains('aberto')) {
        closeProductModal();
        return;
      }
      var cartOverlay = document.getElementById('cart-overlay');
      if (cartOverlay && cartOverlay.classList.contains('aberto')) {
        closeCartDrawer();
        return;
      }
      var checkoutModal = document.getElementById('checkout-modal');
      if (checkoutModal && checkoutModal.classList.contains('aberto')) {
        closeCheckout();
        return;
      }
    }
  });

  /* ==========================================================================
     INITIALIZATION
     ========================================================================== */
  function init() {
    /* Scroll listener (throttled via rAF) */
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(function () {
          handleHeaderScroll();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    /* Initial header check */
    handleHeaderScroll();

    /* Mobile menu */
    menuToggle.addEventListener('click', toggleMobileMenu);

    /* Scroll reveal animations */
    initScrollReveal();

    /* Gallery autoplay */
    startGalleryAutoplay();

    /* Active nav */
    initActiveNav();

    /* Cookie banner */
    initCookieBanner();

    /* Cart badge init */
    getSessionId();
    updateCartBadge();

    /* ===== Load Supabase data ===== */
    loadSiteConfig();
    loadSiteSections();
    loadProducts();
    loadJournal();
    loadRadio();
  }

  /* ==========================================================================
     MINI PLAYER — barra fixa no topo quando na seção Radio
     ========================================================================== */
  (function initMiniPlayer() {
    var miniPlayer = document.getElementById('mini-player');
    var miniTexto = document.getElementById('mini-player-texto');
    var btnIr = document.getElementById('mini-player-ir');
    var btnClose = document.getElementById('mini-player-close');
    if (!miniPlayer) return;

    var playerVisivel = false;
    var playerFechado = false;

    // Mostrar mini player quando o usuário sai da seção Radio
    var radioSection = document.getElementById('radio');
    if (radioSection) {
      var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (entry.isIntersecting) {
            // Usuário está vendo a seção Radio
            miniPlayer.classList.remove('visivel');
            playerVisivel = false;
            // Atualizar texto com primeira playlist
            if (loadedPlaylists.length > 0) {
              miniTexto.textContent = 'Tocando: ' + (loadedPlaylists[0].nome || 'Radio Labareda');
            }
          } else if (!playerFechado && loadedPlaylists.length > 0) {
            // Usuário saiu da seção Radio — mostrar mini player
            miniPlayer.style.display = '';
            setTimeout(function() {
              miniPlayer.classList.add('visivel');
              playerVisivel = true;
            }, 100);
          }
        });
      }, { threshold: 0.1 });
      observer.observe(radioSection);
    }

    if (btnIr) {
      btnIr.addEventListener('click', function() {
        document.getElementById('radio').scrollIntoView({ behavior: 'smooth' });
      });
    }

    if (btnClose) {
      btnClose.addEventListener('click', function() {
        miniPlayer.classList.remove('visivel');
        playerFechado = true;
      });
    }
  })();

  /* ==========================================================================
     BOOKING MODAL — reserva de estada
     ========================================================================== */
  window.abrirBookingModal = function() {
    var modal = document.getElementById('booking-modal');
    modal.classList.add('aberto');
    document.body.style.overflow = 'hidden';
    var today = new Date().toISOString().split('T')[0];
    document.getElementById('booking-checkin').min = today;
    document.getElementById('booking-checkout').min = today;
  };

  function fecharBookingModal() {
    var modal = document.getElementById('booking-modal');
    modal.classList.remove('aberto');
    document.body.style.overflow = '';
  }

  /* Close booking modal on overlay click or close button */
  document.addEventListener('click', function(e) {
    if (e.target.id === 'booking-close' || e.target.id === 'booking-modal') {
      fecharBookingModal();
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      var modal = document.getElementById('booking-modal');
      if (modal && modal.classList.contains('aberto')) {
        fecharBookingModal();
      }
    }
  });

  /* Booking form submit */
  var bookingForm = document.getElementById('booking-form');
  if (bookingForm) {
    bookingForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var btn = document.querySelector('.booking-submit');
      btn.textContent = currentLang === 'pt' ? 'Enviando...' : 'Sending...';
      btn.disabled = true;

      var data = {
        nome: document.getElementById('booking-nome').value,
        email: document.getElementById('booking-email').value,
        telefone: document.getElementById('booking-telefone').value || null,
        checkin: document.getElementById('booking-checkin').value,
        checkout: document.getElementById('booking-checkout').value,
        hospedes: parseInt(document.getElementById('booking-hospedes').value),
        mensagem: document.getElementById('booking-mensagem').value || null,
      };

      supabaseInsert('reservas', data)
        .then(function(ok) {
          if (ok) {
            fecharBookingModal();
            bookingForm.reset();
            showToast(
              currentLang === 'pt'
                ? 'Solicitacao enviada! Entraremos em contato em breve.'
                : 'Request sent! We will contact you soon.',
              false
            );
          } else {
            showToast(
              currentLang === 'pt'
                ? 'Erro ao enviar. Tente novamente.'
                : 'Error sending. Please try again.',
              true
            );
          }
        })
        .catch(function() {
          showToast(
            currentLang === 'pt'
              ? 'Erro ao enviar. Tente novamente.'
              : 'Error sending. Please try again.',
            true
          );
        })
        .finally(function() {
          btn.textContent = currentLang === 'pt' ? 'Solicitar Reserva' : 'Request Booking';
          btn.disabled = false;
        });
    });
  }

  /* ==========================================================================
     JOURNAL MODAL — abrir post completo
     ========================================================================== */
  window.__abrirJournalPost = function(idx) {
    var post = loadedJournalPosts[idx];
    if (!post) return;

    var modal = document.getElementById('journal-modal');
    var imgContainer = document.getElementById('journal-modal-image');
    var titleEl = document.getElementById('journal-modal-title');
    var dateEl = document.getElementById('journal-modal-date');
    var contentEl = document.getElementById('journal-modal-content');
    var tagsEl = document.getElementById('journal-modal-tags');

    var title = currentLang === 'pt' ? (post.titulo_pt || post.titulo) : (post.titulo_en || post.titulo_pt);
    var content = currentLang === 'pt' ? (post.conteudo_pt || post.conteudo) : (post.conteudo_en || post.conteudo_pt);
    var date = formatDate(post.published_at || post.created_at);

    titleEl.textContent = title || 'Sem titulo';
    dateEl.textContent = date;
    contentEl.textContent = content || 'Conteudo em breve...';

    if (post.imagem_capa) {
      imgContainer.innerHTML = '<img src="' + post.imagem_capa + '" alt="' + (title || '') + '">';
    } else {
      imgContainer.innerHTML = '<div class="journal-modal__image--placeholder"></div>';
    }

    if (post.tags && post.tags.length > 0) {
      tagsEl.innerHTML = post.tags.map(function(t) {
        return '<span class="journal-modal__tag">#' + t + '</span>';
      }).join('');
    } else {
      tagsEl.innerHTML = '';
    }

    modal.classList.add('aberto');
    document.body.style.overflow = 'hidden';
  };

  /* Fechar modal */
  document.addEventListener('click', function(e) {
    var modal = document.getElementById('journal-modal');
    if (e.target.id === 'journal-modal-close' || e.target.id === 'journal-modal') {
      modal.classList.remove('aberto');
      document.body.style.overflow = '';
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      var modal = document.getElementById('journal-modal');
      if (modal && modal.classList.contains('aberto')) {
        modal.classList.remove('aberto');
        document.body.style.overflow = '';
      }
    }
  });

  /* Run on DOMContentLoaded or immediately if already loaded */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
