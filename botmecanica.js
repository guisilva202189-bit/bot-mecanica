// ==================================================
// BOT COMPLETO: Registro, Desligamento, Adv, Exoneração, Tempo/Ranking
// ==================================================
const { 
  Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder, 
  ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  Events, StringSelectMenuBuilder, Collection
} = require("discord.js");
const express = require("express");
const fs = require("fs");

// ==================================================
// CONFIGURAÇÃO
// ==================================================
const TOKEN = process.env.TOKEN;
const GUILD_ID = process.env.GUILD_ID;

// Canais e cargos
const CARGO_DESLIGADO = "1425330430265266210";
const CANAL_LOGS = "1427477648828792872";
const CANAL_PAINEL = "1425354918528811040";

const REGISTRO_CHANNEL = "1425341099005841512";
const APROVACAO_CHANNEL = "1425330431070568459";
const PERMITIDO_CARGO = "1425330430281908274";
const CARGOS_APROVADO = [
  "1425330429904289944",
  "1425330430281908276",
  "1427052768127877221"
];

const allowedRoles = [
  "1425330430281908280",
  "1425330430281908281",
  "1425330430281908283",
  "1425330430294360235",
  "1425330430294360236"
];

const advRoles = {
  "Adv 1": "1425330430265266208",
  "Adv 2": "1425330430265266207",
  "Adv 3": "1425330429904289945"
};

const reportChannelApply = "1425330433247281154";
const reportChannelRemove = "1427537887326638144";

const PERMITTED_ROLES = [
  "1425330430294360236",
  "1425330430294360235",
  "1425330430281908283",
  "1425330430281908281",
  "1425330430281908280"
];
const EXONERATED_ROLE_ID = "1425330430265266209";

// Voice channels para contagem de tempo
const callChannels = [
  "1427078834766876702","1425330433477840929","1425330433675235428",
  "1425330433477840936","1425330433477840933","1425330433477840932",
  "1427072570485768344","1425330431070568465","1425330431070568464",
  "1425330431070568463"
];

// Arquivo de tempos
const TEMPOS_FILE = "./tempos.json";
let tempos = {};
if (fs.existsSync(TEMPOS_FILE)) tempos = JSON.parse(fs.readFileSync(TEMPOS_FILE, "utf8"));
function salvarTempos() { fs.writeFileSync(TEMPOS_FILE, JSON.stringify(tempos, null, 2)); }
function formatarTempo(segundos){
  const hrs = Math.floor(segundos/3600);
  const mins = Math.floor((segundos%3600)/60);
  const secs = segundos%60;
  return `${hrs}h ${mins}m ${secs}s`;
}

// Coleção de registros temporários
const registros = new Collection();

// ==================================================
// CLIENTE
// ==================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Channel]
});

// ==================================================
// EXPRESS PARA UPTIME ROBOT
// ==================================================
const app = express();
app.get("/", (req,res)=>res.send("Bot online ✅"));
app.listen(3000, ()=>console.log("Server rodando na porta 3000"));

// ==================================================
// READY
// ==================================================
client.once("ready", async () => {
  console.log(`✅ Bot online como ${client.user.tag}`);

  const guild = await client.guilds.fetch(GUILD_ID);

  // === Painel de Desligamento
  const canalPainel = await guild.channels.fetch(CANAL_PAINEL);
  if(canalPainel){
    const mensagens = await canalPainel.messages.fetch({ limit: 50 });
    const painelExistente = mensagens.find(msg => msg.author.id === client.user.id && msg.embeds.length>0 && msg.embeds[0].title==="📋 Painel de Desligamento");
    if(!painelExistente){
      const embed = new EmbedBuilder()
        .setColor("Red")
        .setTitle("📋 Painel de Desligamento")
        .setDescription("👋 **Solicitação de Desligamento**\nPreencha o formulário abaixo para se desligar da organização. Todos os seus cargos serão removidos automaticamente e você receberá o cargo de **Desligado**.")
        .setFooter({ text: "Sistema de desligamento automático" });
      const botao = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("solicitar_desligamento").setLabel("Solicitar Desligamento").setStyle(ButtonStyle.Danger)
      );
      await canalPainel.send({ embeds:[embed], components:[botao] });
    }
  }

  // === Painel de Registro
  const canalRegistro = await guild.channels.fetch(REGISTRO_CHANNEL);
  if(canalRegistro){
    const mensagens = await canalRegistro.messages.fetch({ limit:50 });
    const registroExistente = mensagens.find(msg => msg.author.id===client.user.id && msg.embeds.length>0 && msg.embeds[0].title==="📋 Registro de Player");
    if(!registroExistente){
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("abrir_registro").setLabel("Registro").setStyle(ButtonStyle.Primary)
      );
      const embed = new EmbedBuilder()
        .setTitle("📋 Registro de Player")
        .setDescription("Clique no botão abaixo para iniciar seu registro.\nApós enviar, um responsável irá aprovar ou negar.")
        .setColor("#FF0000")
        .setFooter({ text:"Sistema de Registro", iconURL: client.user.displayAvatarURL() })
        .setImage("https://i.postimg.cc/fRFd9jhd/race-mecanica.png");
      await canalRegistro.send({ embeds:[embed], components:[row] });
    }
  }
});

// ==================================================
// INTERAÇÕES
// ==================================================
client.on(Events.InteractionCreate, async interaction => {
  // === Modal de Desligamento
  if(interaction.isButton() && interaction.customId==="solicitar_desligamento"){
    const modal = new ModalBuilder().setCustomId("form_desligamento").setTitle("Formulário de Desligamento");
    const idInput = new TextInputBuilder().setCustomId("id_jogo").setLabel("Seu ID no jogo").setStyle(TextInputStyle.Short).setRequired(true);
    const motivoInput = new TextInputBuilder().setCustomId("motivo").setLabel("Motivo do desligamento").setStyle(TextInputStyle.Paragraph).setRequired(true);
    modal.addComponents(new ActionRowBuilder().addComponents(idInput), new ActionRowBuilder().addComponents(motivoInput));
    await interaction.showModal(modal);
  }

  if(interaction.isModalSubmit() && interaction.customId==="form_desligamento"){
    const idJogo = interaction.fields.getTextInputValue("id_jogo");
    const motivo = interaction.fields.getTextInputValue("motivo");
    const membro = interaction.member;
    const guild = interaction.guild;
    const cargosARemover = membro.roles.cache.filter(r=>r.position<guild.members.me.roles.highest.position);
    await membro.roles.remove(cargosARemover).catch(console.log);
    await membro.roles.add(CARGO_DESLIGADO);
    await interaction.reply({ embeds:[new EmbedBuilder().setColor("Red").setTitle("🚪 Desligamento Concluído").setDescription(`Você foi desligado!\n**ID:** ${idJogo}\n**Motivo:** ${motivo}`)], ephemeral:true });
    const canalLogs = await guild.channels.fetch(CANAL_LOGS);
    if(canalLogs) canalLogs.send({ embeds:[new EmbedBuilder().setColor("Red").setTitle("📜 Novo Desligamento").addFields({name:"👤 Usuário",value:`${membro.user.tag} (<@${membro.id}>)`},{name:"🆔 ID",value:idJogo},{name:"💬 Motivo",value:motivo}).setTimestamp()] });
  }

  // === Modal de Registro
  if(interaction.isButton() && interaction.customId==="abrir_registro"){
    const modal = new ModalBuilder().setCustomId("modal_registro").setTitle("Registro de Player");
    const nomeInput = new TextInputBuilder().setCustomId("nome").setLabel("Nome").setStyle(TextInputStyle.Short).setRequired(true);
    const idInput = new TextInputBuilder().setCustomId("id").setLabel("Id").setStyle(TextInputStyle.Short).setRequired(true);
    const recrutadorInput = new TextInputBuilder().setCustomId("recrutador").setLabel("Recrutador").setStyle(TextInputStyle.Short).setRequired(true);
    modal.addComponents(new ActionRowBuilder().addComponents(nomeInput),new ActionRowBuilder().addComponents(idInput),new ActionRowBuilder().addComponents(recrutadorInput));
    await interaction.showModal(modal);
  }

  if(interaction.isModalSubmit() && interaction.customId==="modal_registro"){
    const nome = interaction.fields.getTextInputValue("nome");
    const id = interaction.fields.getTextInputValue("id");
    const recrutador = interaction.fields.getTextInputValue("recrutador");
    registros.set(interaction.user.id,{nome,id});
    const canalAprovacao = await interaction.guild.channels.fetch(APROVACAO_CHANNEL);
    const embedAprovacao = new EmbedBuilder().setTitle("📋 Novo Registro").addFields(
      {name:"Nome | ID",value:`${nome} | ${id}`,inline:true},
      {name:"Recrutador",value:recrutador,inline:true},
      {name:"Discord",value:`<@${interaction.user.id}>`,inline:true}
    ).setFooter({text:`Registrado por ${interaction.user.tag}`,iconURL:interaction.user.displayAvatarURL()}).setColor("#FF0000");
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`aceitar_${interaction.user.id}`).setLabel("Aceitar").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`negar_${interaction.user.id}`).setLabel("Negar").setStyle(ButtonStyle.Danger)
    );
    await canalAprovacao.send({ content:`Registro de: <@${interaction.user.id}>`, embeds:[embedAprovacao], components:[row] });
    await interaction.reply({ content:"Seu registro foi enviado para aprovação!", ephemeral:true });
  }

  // === Botões Aceitar/Negar Registro
  if(interaction.isButton() && (interaction.customId.startsWith("aceitar_") || interaction.customId.startsWith("negar_"))){
    const [acao,userId] = interaction.customId.split("_");
    if(!interaction.member.roles.cache.has(PERMITIDO_CARGO)) return interaction.reply({content:"Você não tem permissão!",ephemeral:true});
    const registro = registros.get(userId);
    if(!registro) return interaction.reply({content:"Registro não encontrado",ephemeral:true});
    const membroAlvo = await interaction.guild.members.fetch(userId);
    const usuario = await client.users.fetch(userId);
    const {nome,id} = registro;
    if(acao==="aceitar"){
      await membroAlvo.setNickname(`${nome} | ${id}`).catch(console.log);
      for(const c of CARGOS_APROVADO) await membroAlvo.roles.add(c).catch(console.log);
      await usuario.send(`✅ Seu registro foi aceito! Nickname e cargos atribuídos.`);
      await interaction.update({content:`✅ Registro aceito por <@${interaction.user.id}>`,components:[]});
    } else {
      await usuario.send(`❌ Seu registro foi negado.`);
      await interaction.update({content:`❌ Registro negado por <@${interaction.user.id}>`,components:[]});
    }
    registros.delete(userId);
  }

  // ==================================================
  // COMANDOS SLASH (Advertência, Remoção, Exoneração)
  // ==================================================
  if(!interaction.isChatInputCommand()) return;

  // === /aplicaradv
  if(interaction.commandName==="aplicaradv"){
    const member = interaction.options.getMember("member");
    const idJogo = interaction.options.getString("id_jogo");
    const motivo = interaction.options.getString("motivo");
    const provas = interaction.options.getString("provas");
    if(!interaction.member.roles.cache.some(r=>allowedRoles.includes(r.id))) return interaction.reply({content:"Você não tem permissão.",ephemeral:true});
    const select = new StringSelectMenuBuilder().setCustomId("selecionar_adv").setPlaceholder("Escolha a advertência").addOptions([
      {label:"Adv 1",value:"Adv 1"},{label:"Adv 2",value:"Adv 2"},{label:"Adv 3",value:"Adv 3"}
    ]);
    const row = new ActionRowBuilder().addComponents(select);
    await interaction.reply({content:`Selecione a advertência para <@${member.id}>`,components:[row],ephemeral:true});
    const filter = i=>i.user.id===interaction.user.id;
    const collector = interaction.channel.createMessageComponentCollector({filter,time:60000,max:1});
    collector.on("collect",async i=>{
      const punição = i.values[0];
      const cargoAdv = advRoles[punição];
      if(!cargoAdv) return i.update({content:"Punição inválida",components:[],ephemeral:true});
      await member.roles.add(cargoAdv).catch(console.log);
      const embed = new EmbedBuilder().setTitle("🛑 Advertência Aplicada").setColor("#FF0000").addFields(
        {name:"👤 Usuário",value:`<@${member.id}>`,inline:true},
        {name:"🆔 ID do Jogo",value:idJogo,inline:true},
        {name:"📌 Motivo",value:motivo},
        {name:"🔗 Provas",value:provas},
        {name:"⚠️ Punição",value:punição}
      ).setFooter({text:`Aplicado por: ${interaction.user.tag}`}).setTimestamp();
      const reportChannel = await client.channels.fetch(reportChannelApply);
      reportChannel.send({embeds:[embed]});
      await i.update({content:`Advertência ${punição} aplicada a ${member}`,components:[],ephemeral:true});
      member.send({content:`Você recebeu uma advertência!\nMotivo: ${motivo}\nPunição: ${punição}`}).catch(()=>{});
    });
  }

  // === /removeradv
  if(interaction.commandName==="removeradv"){
    const member = interaction.options.getMember("member");
    const adv = interaction.options.getString("adv");
    const motivo = interaction.options.getString("motivo");
    if(!interaction.member.roles.cache.some(r=>allowedRoles.includes(r.id))) return interaction.reply({content:"Você não tem permissão.",ephemeral:true});
    const cargoAdv = advRoles[adv];
    if(!cargoAdv) return interaction.reply({content:"Advertência inválida",ephemeral:true});
    await member.roles.remove(cargoAdv).catch(console.log);
    const embed = new EmbedBuilder().setTitle("✅ Advertência Removida").setColor("#00FF00").addFields(
      {name:"👤 Usuário",value:`<@${member.id}>`,inline:true},
      {name:"⚠️ Advertência Removida",value:adv,inline:true},
      {name:"📌 Motivo",value:motivo}
    ).setFooter({text:`Removido por: ${interaction.user.tag}`}).setTimestamp();
    const reportChannel = await client.channels.fetch(reportChannelRemove);
    reportChannel.send({embeds:[embed]});
    interaction.reply({content:`Advertência removida de ${member}`,ephemeral:true});
    member.send({content:`Sua advertência "${adv}" foi removida.\nMotivo: ${motivo}`}).catch(()=>{});
  }

  // === /exonerar
  if(interaction.commandName==="exonerar"){
    const member = interaction.options.getMember("member");
    const idJogo = interaction.options.getString("id_jogo");
    const motivo = interaction.options.getString("motivo");
    const provas = interaction.options.getString("provas");
    if(!interaction.member.roles.cache.some(r=>PERMITTED_ROLES.includes(r.id))) return interaction.reply({content:"Você não tem permissão.",ephemeral:true});
    const rolesToRemove = member.roles.cache.filter(r=>r.position<interaction.guild.members.me.roles.highest.position);
    await member.roles.remove(rolesToRemove);
    await member.roles.add(EXONERATED_ROLE_ID);
    const embed = new EmbedBuilder().setTitle("🚨 Jogador Exonerado").setColor("#FF0000").addFields(
      {name:"Jogador",value:`${member}`,inline:true},
      {name:"ID no Jogo",value:idJogo,inline:true},
      {name:"Punição",value:`<@&${EXONERATED_ROLE_ID}>`,inline:true},
      {name:"Motivo",value:motivo},
      {name:"Provas",value:provas}
    ).setFooter({text:"Sistema de Exoneração"}).setTimestamp();
    await interaction.reply({embeds:[embed]});
    member.send({content:`🚨 Você foi exonerado.\nMotivo: ${motivo}\nProvas: ${provas}`}).catch(()=>{});
  }

  // === Ranking / Tempo
  if(interaction.commandName==="ranking" || interaction.commandName==="tempo" || interaction.commandName==="tempo2"){
    let guild = interaction.guild;
    let members = await guild.members.fetch();
    let arr = Object.entries(tempos).map(([id,seg])=>({id,seg}));
    arr.sort((a,b)=>b.seg-a.seg);
    let text = arr.slice(0,10).map((e,i)=>`${i+1}. <@${e.id}> - ${formatarTempo(e.seg)}`).join("\n");
    await interaction.reply({content:`🏆 Ranking de Tempo\n${text}`,ephemeral:true});
  }

});

// ==================================================
// CONTAGEM AUTOMÁTICA EM VOICE CHANNELS
// ==================================================
client.on("voiceStateUpdate",(oldState,newState)=>{
  // Saiu da call
  if(oldState.channelId && callChannels.includes(oldState.channelId)){
    const id = oldState.member.id;
    if(!tempos[id]) tempos[id]=0;
    // Atualização será pelo setInterval
  }
});

// Intervalo para contar tempo a cada minuto
setInterval(()=>{
  client.guilds.cache.get(GUILD_ID)?.members.cache.forEach(m=>{
    if(m.voice.channelId && callChannels.includes(m.voice.channelId)){
      if(!tempos[m.id]) tempos[m.id]=0;
      tempos[m.id]+=60;
    }
  });
  salvarTempos();
},60000);

// ==================================================
// LOGIN
// ==================================================
client.login(TOKEN);
