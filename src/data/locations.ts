export interface IndianCity {
  id: string;
  name: string;
}

export interface IndianState {
  code: string;
  name: string;
  cities: IndianCity[];
}

export const INDIAN_STATES_AND_CITIES: IndianState[] = [
  {
    code: 'KA',
    name: 'Karnataka',
    cities: [
      { id: 'blr', name: 'Bengaluru' },
      { id: 'mys', name: 'Mysuru' },
      { id: 'hub', name: 'Hubballi-Dharwad' },
      { id: 'mng', name: 'Mangaluru' },
      { id: 'bel', name: 'Belagavi' },
      { id: 'dav', name: 'Davanagere' },
      { id: 'shm', name: 'Shivamogga' },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    cities: [
      { id: 'bom', name: 'Mumbai' },
      { id: 'pun', name: 'Pune' },
      { id: 'nag', name: 'Nagpur' },
      { id: 'tha', name: 'Thane' },
      { id: 'nas', name: 'Nashik' },
      { id: 'aur', name: 'Chhatrapati Sambhajinagar' },
      { id: 'sol', name: 'Solapur' },
      { id: 'nav', name: 'Navi Mumbai' },
    ],
  },
  {
    code: 'DL',
    name: 'Delhi NCR',
    cities: [
      { id: 'del', name: 'Delhi NCR' },
      { id: 'ndl', name: 'New Delhi' },
      { id: 'gur', name: 'Gurugram' },
      { id: 'noi', name: 'Noida' },
      { id: 'far', name: 'Faridabad' },
      { id: 'gha', name: 'Ghaziabad' },
      { id: 'gno', name: 'Greater Noida' },
    ],
  },
  {
    code: 'TG',
    name: 'Telangana',
    cities: [
      { id: 'hyd', name: 'Hyderabad' },
      { id: 'war', name: 'Warangal' },
      { id: 'niz', name: 'Nizamabad' },
      { id: 'kar', name: 'Karimnagar' },
      { id: 'kham', name: 'Khammam' },
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    cities: [
      { id: 'che', name: 'Chennai' },
      { id: 'cbe', name: 'Coimbatore' },
      { id: 'mdu', name: 'Madurai' },
      { id: 'trc', name: 'Tiruchirappalli' },
      { id: 'slm', name: 'Salem' },
      { id: 'tir', name: 'Tirunelveli' },
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    cities: [
      { id: 'amd', name: 'Ahmedabad' },
      { id: 'sur', name: 'Surat' },
      { id: 'vad', name: 'Vadodara' },
      { id: 'raj', name: 'Rajkot' },
      { id: 'bha', name: 'Bhavnagar' },
      { id: 'gan', name: 'Gandhinagar' },
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    cities: [
      { id: 'ccu', name: 'Kolkata' },
      { id: 'how', name: 'Howrah' },
      { id: 'dgp', name: 'Durgapur' },
      { id: 'asn', name: 'Asansol' },
      { id: 'slg', name: 'Siliguri' },
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    cities: [
      { id: 'jai', name: 'Jaipur' },
      { id: 'jod', name: 'Jodhpur' },
      { id: 'kot', name: 'Kota' },
      { id: 'uda', name: 'Udaipur' },
      { id: 'bik', name: 'Bikaner' },
      { id: 'ajm', name: 'Ajmer' },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    cities: [
      { id: 'lko', name: 'Lucknow' },
      { id: 'knp', name: 'Kanpur' },
      { id: 'vns', name: 'Varanasi' },
      { id: 'agr', name: 'Agra' },
      { id: 'prg', name: 'Prayagraj' },
      { id: 'mrt', name: 'Meerut' },
      { id: 'bly', name: 'Bareilly' },
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    cities: [
      { id: 'ind', name: 'Indore' },
      { id: 'bho', name: 'Bhopal' },
      { id: 'jbp', name: 'Jabalpur' },
      { id: 'gwl', name: 'Gwalior' },
      { id: 'ujj', name: 'Ujjain' },
    ],
  },
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    cities: [
      { id: 'vzg', name: 'Visakhapatnam' },
      { id: 'vij', name: 'Vijayawada' },
      { id: 'gnt', name: 'Guntur' },
      { id: 'tir_ap', name: 'Tirupati' },
      { id: 'kurn', name: 'Kurnool' },
    ],
  },
  {
    code: 'KL',
    name: 'Kerala',
    cities: [
      { id: 'cok', name: 'Kochi' },
      { id: 'trv', name: 'Thiruvananthapuram' },
      { id: 'koz', name: 'Kozhikode' },
      { id: 'tsr', name: 'Thrissur' },
      { id: 'koll', name: 'Kollam' },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    cities: [
      { id: 'lud', name: 'Ludhiana' },
      { id: 'asr', name: 'Amritsar' },
      { id: 'jal', name: 'Jalandhar' },
      { id: 'pat', name: 'Patiala' },
      { id: 'bti', name: 'Bathinda' },
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    cities: [
      { id: 'fbd', name: 'Faridabad' },
      { id: 'pan', name: 'Panipat' },
      { id: 'amb', name: 'Ambala' },
      { id: 'karn', name: 'Karnal' },
      { id: 'his', name: 'Hisar' },
      { id: 'roh', name: 'Rohtak' },
    ],
  },
  {
    code: 'BR',
    name: 'Bihar',
    cities: [
      { id: 'pat_b', name: 'Patna' },
      { id: 'gay', name: 'Gaya' },
      { id: 'bhg', name: 'Bhagalpur' },
      { id: 'muz', name: 'Muzaffarpur' },
    ],
  },
  {
    code: 'OR',
    name: 'Odisha',
    cities: [
      { id: 'bbi', name: 'Bhubaneswar' },
      { id: 'ctc', name: 'Cuttack' },
      { id: 'rkl', name: 'Rourkela' },
      { id: 'ber', name: 'Berhampur' },
    ],
  },
  {
    code: 'AS',
    name: 'Assam',
    cities: [
      { id: 'gau', name: 'Guwahati' },
      { id: 'sil', name: 'Silchar' },
      { id: 'dib', name: 'Dibrugarh' },
      { id: 'jor', name: 'Jorhat' },
    ],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    cities: [
      { id: 'ran', name: 'Ranchi' },
      { id: 'jsr', name: 'Jamshedpur' },
      { id: 'dhn', name: 'Dhanbad' },
      { id: 'bok', name: 'Bokaro' },
    ],
  },
  {
    code: 'CG',
    name: 'Chhattisgarh',
    cities: [
      { id: 'rai', name: 'Raipur' },
      { id: 'bhi', name: 'Bhilai' },
      { id: 'bil', name: 'Bilaspur' },
      { id: 'kor', name: 'Korba' },
    ],
  },
  {
    code: 'UK',
    name: 'Uttarakhand',
    cities: [
      { id: 'deh', name: 'Dehradun' },
      { id: 'hwr', name: 'Haridwar' },
      { id: 'rsh', name: 'Rishikesh' },
      { id: 'hld', name: 'Haldwani' },
    ],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    cities: [
      { id: 'sml', name: 'Shimla' },
      { id: 'dhm', name: 'Dharamshala' },
      { id: 'sol_hp', name: 'Solan' },
      { id: 'man', name: 'Mandi' },
    ],
  },
  {
    code: 'GA',
    name: 'Goa',
    cities: [
      { id: 'pnj', name: 'Panaji' },
      { id: 'mrg', name: 'Margao' },
      { id: 'vsc', name: 'Vasco da Gama' },
      { id: 'map', name: 'Mapusa' },
    ],
  },
  {
    code: 'TR',
    name: 'Tripura',
    cities: [
      { id: 'agt', name: 'Agartala' },
      { id: 'uda_tr', name: 'Udaipur' },
      { id: 'dhr', name: 'Dharmanagar' },
    ],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    cities: [
      { id: 'shl', name: 'Shillong' },
      { id: 'tur', name: 'Tura' },
      { id: 'jow', name: 'Jowai' },
    ],
  },
  {
    code: 'MN',
    name: 'Manipur',
    cities: [
      { id: 'imp', name: 'Imphal' },
      { id: 'chd_mn', name: 'Churachandpur' },
      { id: 'thb', name: 'Thoubal' },
    ],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    cities: [
      { id: 'koh', name: 'Kohima' },
      { id: 'dmp', name: 'Dimapur' },
      { id: 'mok', name: 'Mokokchung' },
    ],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    cities: [
      { id: 'azl', name: 'Aizawl' },
      { id: 'lun', name: 'Lunglei' },
      { id: 'cha', name: 'Champhai' },
    ],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    cities: [
      { id: 'gtx', name: 'Gangtok' },
      { id: 'nam', name: 'Namchi' },
      { id: 'gey', name: 'Geyzing' },
    ],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    cities: [
      { id: 'itn', name: 'Itanagar' },
      { id: 'nah', name: 'Naharlagun' },
      { id: 'pas', name: 'Pasighat' },
    ],
  },
  // Union Territories
  {
    code: 'CH',
    name: 'Chandigarh',
    cities: [
      { id: 'chd', name: 'Chandigarh' },
    ],
  },
  {
    code: 'JK',
    name: 'Jammu and Kashmir',
    cities: [
      { id: 'srn', name: 'Srinagar' },
      { id: 'jmu', name: 'Jammu' },
      { id: 'ant', name: 'Anantnag' },
    ],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    cities: [
      { id: 'leh', name: 'Leh' },
      { id: 'kgl', name: 'Kargil' },
    ],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    cities: [
      { id: 'pdy', name: 'Puducherry' },
      { id: 'kkl', name: 'Karaikal' },
    ],
  },
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    cities: [
      { id: 'ixz', name: 'Port Blair' },
    ],
  },
  {
    code: 'DN',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    cities: [
      { id: 'dmn', name: 'Daman' },
      { id: 'diu', name: 'Diu' },
      { id: 'slv', name: 'Silvassa' },
    ],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    cities: [
      { id: 'kvr', name: 'Kavaratti' },
      { id: 'agt_ld', name: 'Agatti' },
    ],
  },
];
