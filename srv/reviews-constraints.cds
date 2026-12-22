using ReviewsService from './reviews-service';

// Access control restrictions on entity Reviews
annotate ReviewsService.Reviews with @restrict:[
  { grant:'READ',   to:'any' },                 // everybody can read reviews
  { grant:'CREATE', to:'authenticated-user' },  // users must login to add reviews
  { grant:'UPDATE', to:'authenticated-user', where:'reviewer=$user' },
  { grant:'DELETE', to:'admin' },
];

// Keep reads public while requiring an identity for the actions.
annotate ReviewsService with @requires:'any';
annotate ReviewsService.like with @requires:'identified-user';
annotate ReviewsService.unlike with @requires:'identified-user';
