import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import * as Location from 'expo-location';
import QrCameraScannerModal from '../../../components/QrCameraScannerModal';
import { pointagesApi } from '../../pointages/api';
import { getOrCreateDeviceId, parseQrPayload } from '../../../utils/deviceGeo';
import { readPhoneClockCredential } from '../../../utils/phoneClockCredential';

export default function PhoneClockScreen({ onBack }) {
  const [scan,setScan]=useState(false);
  const [type,setType]=useState('entree');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const submitting=useRef(false);
  const onScan=async(raw)=>{
    if(submitting.current)return;
    submitting.current=true;
    setScan(false);setBusy(true);setMessage('');
    try {
      const qr=parseQrPayload(raw);
      if(qr.kind!=='clock'||!qr.site_id||!qr.signed||qr.expired)throw new Error('Utilisez un QR signé et encore valide du site.');
      const proof=await readPhoneClockCredential();
      if(!proof)throw new Error('Faites renouveler l’enrôlement de ce téléphone par les RH.');
      const permission=await Location.requestForegroundPermissionsAsync();
      if(permission.status!=='granted')throw new Error('Autorisez la localisation pour pointer sur le site.');
      const loc=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});
      if(loc.mocked===true)throw new Error('Position GPS réelle requise.');
      const device_id=await getOrCreateDeviceId();
      const result=await pointagesApi.pointageMobile({
        methode:'qrcode',qr_token:qr.raw,site_id:qr.site_id,device_id,type_pointage:type,
        latitude:loc.coords.latitude,longitude:loc.coords.longitude,accuracy:loc.coords.accuracy,
      },{headers:{'X-Pointage-Telephone':proof.token},skipAuthLogout:true});
      if(!result?.success) throw new Error(result?.message||'Pointage non enregistré.');
      setMessage(type==='entree'?'Entrée enregistrée.':'Sortie enregistrée.');
    }catch(err){setMessage(err?.message||'Pointage indisponible. Réessayez avec une connexion réseau.');}
    finally{submitting.current=false;setBusy(false);}
  };
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>Pointage sans connexion</Text>
    <Text>Choisissez Entrée ou Sortie, puis scannez le QR affiché sur votre site. Ce parcours ne donne pas accès à votre compte.</Text>
    <View style={s.actions}>{[['entree','Entrée'],['sortie','Sortie']].map(([key,label])=>
      <Pressable key={key} accessibilityRole="button" accessibilityState={{selected:type===key}} disabled={busy} onPress={()=>setType(key)} style={[s.choice,type===key&&s.selected]}><Text>{label}</Text></Pressable>)}</View>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>setScan(true)} style={s.primary}><Text style={s.white}>{busy?'Vérification en cours…':'Scanner le QR du site'}</Text></Pressable>
    {message?<Text accessibilityLiveRegion="polite">{message}</Text>:null}
    <Pressable accessibilityRole="button" disabled={busy} onPress={onBack} style={s.choice}><Text>Retour à la connexion</Text></Pressable>
    <QrCameraScannerModal visible={scan} onClose={()=>setScan(false)} onScan={onScan}/>
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,paddingTop:55,gap:16,backgroundColor:'#fff',flexGrow:1},title:{fontSize:23,fontWeight:'700'},actions:{flexDirection:'row',gap:10},choice:{padding:13,borderColor:'#94A3B8',borderWidth:1,borderRadius:8},selected:{backgroundColor:'#CCFBF1',borderColor:'#0D9488'},primary:{padding:14,borderRadius:8,backgroundColor:'#0F766E'},white:{color:'#fff',fontWeight:'700'}});

