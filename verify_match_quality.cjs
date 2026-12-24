const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const c={};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[2]||'dist/ux/matching.js','utf8'),c);const P=c.ProcessMatching;
const dairy='Молочное производство', fish='Рыба', bread='Хлеб', drinks='Напитки';
const cases=[
[dairy,'Наполнение потребительской тары','Фасовка','Фасовочный автомат','Масса дозы',true],
[dairy,'Пастеризация молока','Пастеризация','Пастеризатор','Температура пастеризации',true],
[dairy,'Пастеризация молока','Стерилизация','Автоклав','Температура',false],
[dairy,'Пастеризация молока','Фасовка','Фасовочный автомат','Масса дозы',false],
[dairy,'Выполнить гомогенизацию','Гомогенизация','Гомогенизатор','Давление гомогенизации',true],
[dairy,'Нормализовать массовую долю жира','Нормализация','Нормализатор','Массовая доля жира',true],
[dairy,'Безразборная мойка','Мойка CIP','CIP-станция','Температура моющего раствора',true],
[dairy,'Подтвердить выполнение санитарной обработки','Мойка CIP','CIP-станция','Температура моющего раствора',false],
[dairy,'Оформить допуск партии после пастеризации','Пастеризация','Пастеризатор','Температура пастеризации',false],
[dairy,'Учесть простои и причины остановок','Учёт остановок','Журнал событий','Длительность простоя',true],
[dairy,'Учесть простои и причины остановок','Учёт ферментного препарата','Дозатор','Активность фермента',false],
[dairy,'Охладить молоко','Замораживание','Морозильный туннель','Температура замороженной продукции',false],
[fish,'Филетирование','Разделка рыбы','Филетировочная машина','Выход филе',true],
[fish,'Шоковое замораживание','Замораживание','Морозильный аппарат','Температура камеры',true],
[fish,'Горячее копчение','Копчение','Коптильная камера','Температура копчения',true],
[fish,'Шоковое замораживание','Копчение','Коптильная камера','Температура копчения',false],
[bread,'Замес теста','Замес','Тестомес','Скорость замеса',true],
[bread,'Расстойка заготовок','Расстойка','Расстоечная камера','Температура расстойки',true],
[bread,'Выпечка хлеба','Выпечка','Печь','Температура выпечки',true],
[bread,'Расстойка заготовок','Выпечка','Печь','Температура выпечки',false],
[drinks,'Карбонизация напитка','Карбонизация','Карбонизатор','Давление CO2',true],
[drinks,'Наполнение бутылок','Фасовка','Фасовочный автомат','Доза наполнения',true],
[drinks,'Bottle filling','Фасовка','Фасовочный автомат','Доза наполнения',true],
[drinks,'Water treatment','Водоподготовка','Система водоподготовки','Расход воды',true],
[fish,'Filleting','Разделка рыбы','Филетировочная машина','Выход филе',true],
[bread,'Baking','Выпечка','Печь','Температура выпечки',true],
[dairy,'Проверить качество готовой продукции','Приёмка','Лаборатория','Жир сырого молока',false]
];
let tp=0,fp=0,fn=0,tn=0;for(const [sector,name,stage,asset,metric,expected] of cases){const n={id:'x',name,type:'task'},p={ux:{industry:sector},process:{nodes:[n],edges:[]}},m={'Направление':sector,'Этап':stage,'Оборудование / узел':asset,'Показатель':metric};const r=P.rank(p,m,n),actual=r.suggested;if(actual&&expected)tp++;else if(actual)fp++;else if(expected)fn++;else tn++;if(actual!==expected)console.log('MISS',name,metric,r.reason);}
console.log(JSON.stringify({cases:cases.length,tp,fp,fn,tn,precision:tp/(tp+fp),recall:tp/(tp+fn),F1:2*tp/(2*tp+fp+fn)}));if(!process.argv[2]){assert.equal(fp,0);assert.equal(fn,0);const a={'Направление':dairy,'Этап':'Фасовка','Показатель':'Масса дозы'},b={'Направление':dairy,'Этап':'Мойка','Показатель':'Температура'};const idx=P.createIndex([a,b]);assert(idx.query('Фасовка масса дозы')(a)>idx.query('Фасовка масса дозы')(b));console.log('PASS matching quality and BM25')}
const ingredient={'Направление':dairy,'Этап':'Подготовка смеси','Оборудование / узел':'Дозатор ингредиентов','Показатель':'Масса закваски'};
const packaging={'Направление':dairy,'Этап':'Розлив','Оборудование / узел':'Фасовочный автомат','Показатель':'Доза наполнения'};
const op={id:'d',type:'task',name:'Дозирование закваски в смесь'},proc={ux:{industry:dairy},process:{nodes:[op],edges:[]}};
assert.equal(P.rank(proc,packaging,op).suggested,false);
assert.equal(P.rank(proc,ingredient,op).suggested,true);
const ci=P.createIndex([ingredient,packaging]);assert(ci.concept(['mix'],ingredient)>ci.concept(['mix'],packaging));
console.log('PASS: dosing-object distinction and concept similarity.');
